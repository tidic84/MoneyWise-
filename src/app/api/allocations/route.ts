import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// GET - Récupérer toutes les allocations de l'utilisateur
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
    const type = searchParams.get('type') // 'monthly', 'quarterly', 'yearly', 'onetime'
    const completed = searchParams.get('completed')

    const whereClause: any = {
      userId: user.id
    }

    if (type) {
      whereClause.type = type
    }

    if (completed !== null) {
      whereClause.completed = completed === 'true'
    }

    const allocations = await prisma.allocation.findMany({
      where: whereClause,
      include: {
        category: true,
        bankAccount: true,
        transactions: {
          where: {
            type: 'expense'
          }
        }
      },
      orderBy: [
        { completed: 'asc' },
        { type: 'asc' }, // monthly first, then onetime
        { startDate: 'desc' }
      ]
    })

    // Calculer les montants dépensés pour chaque allocation
    const allocationsWithSpent = allocations.map(allocation => {
      const spent = allocation.transactions.reduce((sum, transaction) => {
        return sum + Math.abs(transaction.amount)
      }, 0)

      const remaining = allocation.amount - spent
      const percentage = allocation.amount > 0 ? (spent / allocation.amount) * 100 : 0

      return {
        ...allocation,
        spent,
        remaining,
        percentage: Math.round(percentage * 100) / 100,
        isOverBudget: spent > allocation.amount,
        transactions: undefined // Ne pas exposer les transactions dans la liste
      }
    })

    return NextResponse.json(allocationsWithSpent)
  } catch (error) {
    console.error('Erreur lors de la récupération des allocations:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// POST - Créer une nouvelle allocation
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
    const { name, description, amount, type, startDate, endDate, targetDate, currency = 'EUR', categoryId, bankAccountId } = body

    // Validation des données
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return NextResponse.json({ error: 'Le nom de l\'allocation est requis' }, { status: 400 })
    }

    if (!amount || typeof amount !== 'number' || amount <= 0) {
      return NextResponse.json({ error: 'Le montant doit être un nombre positif' }, { status: 400 })
    }

    if (!type || !['monthly', 'quarterly', 'yearly', 'onetime'].includes(type)) {
      return NextResponse.json({ error: 'Type d\'allocation invalide' }, { status: 400 })
    }

    if (!startDate) {
      return NextResponse.json({ error: 'La date de début est requise' }, { status: 400 })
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

    // Vérifier le compte bancaire si fourni
    if (bankAccountId) {
      const bankAccount = await prisma.bankAccount.findFirst({
        where: {
          id: bankAccountId,
          userId: user.id
        }
      })

      if (!bankAccount) {
        return NextResponse.json({ error: 'Compte bancaire introuvable' }, { status: 404 })
      }
    }

    // Calculer la date de fin automatiquement si ce n'est pas onetime
    let calculatedEndDate = endDate ? new Date(endDate) : null

    if (type !== 'onetime') {
      const start = new Date(startDate)
      switch (type) {
        case 'monthly':
          calculatedEndDate = new Date(start.getFullYear(), start.getMonth() + 1, 0)
          break
        case 'quarterly':
          calculatedEndDate = new Date(start.getFullYear(), start.getMonth() + 3, 0)
          break
        case 'yearly':
          calculatedEndDate = new Date(start.getFullYear() + 1, start.getMonth(), 0)
          break
      }
    }

    const allocation = await prisma.allocation.create({
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        amount,
        type,
        startDate: new Date(startDate),
        endDate: calculatedEndDate,
        targetDate: targetDate ? new Date(targetDate) : null,
        currency,
        userId: user.id,
        categoryId: categoryId || null,
        bankAccountId: bankAccountId || null
      },
      include: {
        category: true,
        bankAccount: true
      }
    })

    return NextResponse.json(allocation, { status: 201 })
  } catch (error) {
    console.error('Erreur lors de la création de l\'allocation:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
