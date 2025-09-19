import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// GET - Récupérer toutes les transactions de l'utilisateur
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'Utilisateur introuvable' }, { status: 404 })
    }

    const { searchParams } = new URL(request.url)
    const bankAccountId = searchParams.get('bankAccountId')
    const categoryId = searchParams.get('categoryId')
    const type = searchParams.get('type') // 'income' ou 'expense'
    const limit = searchParams.get('limit')
    const offset = searchParams.get('offset')

    const whereClause: any = {
      userId: user.id
    }

    if (bankAccountId) {
      whereClause.bankAccountId = bankAccountId
    }

    if (categoryId) {
      whereClause.categoryId = categoryId
    }

    if (type && (type === 'income' || type === 'expense')) {
      whereClause.type = type
    }

    const transactions = await prisma.transaction.findMany({
      where: whereClause,
      include: {
        category: true,
        bankAccount: true,
        budget: true
      },
      orderBy: [
        { date: 'desc' },
        { createdAt: 'desc' }
      ],
      ...(limit && { take: parseInt(limit) }),
      ...(offset && { skip: parseInt(offset) })
    })

    // Compter le total pour la pagination
    const total = await prisma.transaction.count({
      where: whereClause
    })

    return NextResponse.json({
      transactions,
      total,
      limit: limit ? parseInt(limit) : null,
      offset: offset ? parseInt(offset) : 0
    })
  } catch (error) {
    console.error('Erreur lors de la récupération des transactions:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// POST - Créer une nouvelle transaction
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'Utilisateur introuvable' }, { status: 404 })
    }

    const body = await request.json()
    const { description, amount, type, date, categoryId, bankAccountId, budgetId } = body

    // Validation des données
    if (!description || typeof description !== 'string' || description.trim().length === 0) {
      return NextResponse.json({ error: 'La description est requise' }, { status: 400 })
    }

    if (!amount || typeof amount !== 'number') {
      return NextResponse.json({ error: 'Le montant est requis et doit être un nombre' }, { status: 400 })
    }

    if (!type || (type !== 'income' && type !== 'expense')) {
      return NextResponse.json({ error: 'Le type doit être "income" ou "expense"' }, { status: 400 })
    }

    if (!bankAccountId) {
      return NextResponse.json({ error: 'Le compte bancaire est requis' }, { status: 400 })
    }

    // Vérifier que le compte bancaire appartient à l'utilisateur
    const bankAccount = await prisma.bankAccount.findFirst({
      where: {
        id: bankAccountId,
        userId: user.id
      }
    })

    if (!bankAccount) {
      return NextResponse.json({ error: 'Compte bancaire introuvable' }, { status: 404 })
    }

    // Vérifier la catégorie si fournie
    if (categoryId) {
      const category = await prisma.category.findFirst({
        where: {
          id: categoryId,
          userId: user.id
        }
      })

      if (!category) {
        return NextResponse.json({ error: 'Catégorie introuvable' }, { status: 404 })
      }
    }

    // Vérifier le budget si fourni
    if (budgetId) {
      const budget = await prisma.budget.findFirst({
        where: {
          id: budgetId,
          userId: user.id
        }
      })

      if (!budget) {
        return NextResponse.json({ error: 'Budget introuvable' }, { status: 404 })
      }
    }

    const transactionDate = date ? new Date(date) : new Date()

    // Créer la transaction et gérer l'impact sur le budget/compte
    const result = await prisma.$transaction(async (tx) => {
      // Créer la transaction
      const transaction = await tx.transaction.create({
        data: {
          description: description.trim(),
          amount: type === 'expense' ? -Math.abs(amount) : Math.abs(amount),
          type,
          date: transactionDate,
          userId: user.id,
          bankAccountId,
          categoryId: categoryId || null,
          budgetId: budgetId || null
        },
        include: {
          category: true,
          bankAccount: true,
          budget: true
        }
      })

      let balanceChange = 0

      if (type === 'expense' && budgetId) {
        // Si la dépense utilise un budget, calculer l'impact
        const budget = await tx.budget.findUnique({
          where: { id: budgetId }
        })

        if (budget) {
          // Calculer le total dépensé AVANT cette transaction
          const previousSpent = await tx.transaction.aggregate({
            where: {
              budgetId: budgetId,
              type: 'expense',
              id: { not: transaction.id } // Exclure cette transaction
            },
            _sum: { amount: true }
          })

          const previousTotal = Math.abs(previousSpent._sum.amount || 0)
          const newTotal = previousTotal + Math.abs(amount)
          
          // Calculer si cette transaction fait dépasser le budget
          const previousOverspent = Math.max(0, previousTotal - budget.amount)
          const newOverspent = Math.max(0, newTotal - budget.amount)
          
          // La différence de dépassement est ce qu'on déduit du compte
          balanceChange = -(newOverspent - previousOverspent)
        } else {
          // Si le budget n'existe pas, traiter comme une dépense normale
          balanceChange = -Math.abs(amount)
        }
      } else if (type === 'expense') {
        // Dépense sans budget, déduire du compte
        balanceChange = -Math.abs(amount)
      } else {
        // Revenu, ajouter au compte
        balanceChange = Math.abs(amount)
      }

      // Mettre à jour le solde du compte bancaire seulement si nécessaire
      if (balanceChange !== 0) {
        await tx.bankAccount.update({
          where: { id: bankAccountId },
          data: {
            balance: {
              increment: balanceChange
            }
          }
        })
      }

      return transaction
    })

    return NextResponse.json(result, { status: 201 })
  } catch (error) {
    console.error('Erreur lors de la création de la transaction:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
