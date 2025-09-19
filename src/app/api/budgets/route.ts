import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// GET - Récupérer tous les budgets de l'utilisateur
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
    const categoryId = searchParams.get('categoryId')
    const bankAccountId = searchParams.get('bankAccountId')
    const period = searchParams.get('period')
    const active = searchParams.get('active') // budgets actifs (non expirés)

    const whereClause: any = {
      userId: user.id
    }

    if (categoryId) {
      whereClause.categoryId = categoryId
    }

    if (bankAccountId) {
      whereClause.bankAccountId = bankAccountId
    }

    if (period) {
      whereClause.period = period
    }

    // Filtrer les budgets actifs (non expirés)
    if (active === 'true') {
      whereClause.OR = [
        { endDate: null },
        { endDate: { gte: new Date() } }
      ]
    }

    const budgets = await prisma.budget.findMany({
      where: whereClause,
      include: {
        category: true,
        bankAccount: true,
        transactions: {
          where: {
            date: {
              gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) // Ce mois-ci
            }
          }
        }
      },
      orderBy: [
        { startDate: 'desc' },
        { createdAt: 'desc' }
      ]
    })

    // Calculer les montants dépensés pour chaque budget
    const budgetsWithSpent = budgets.map(budget => {
      const spent = budget.transactions.reduce((sum, transaction) => {
        return sum + Math.abs(transaction.amount)
      }, 0)

      const remaining = budget.amount - spent
      const percentage = budget.amount > 0 ? (spent / budget.amount) * 100 : 0

      return {
        ...budget,
        spent,
        remaining,
        percentage: Math.round(percentage * 100) / 100,
        isOverBudget: spent > budget.amount,
        transactions: undefined // Ne pas exposer les transactions dans la liste
      }
    })

    return NextResponse.json(budgetsWithSpent)
  } catch (error) {
    console.error('Erreur lors de la récupération des budgets:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// POST - Créer un nouveau budget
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
    const { name, amount, period, startDate, endDate, currency = 'EUR', categoryId, bankAccountId } = body

    // Validation des données
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return NextResponse.json({ error: 'Le nom du budget est requis' }, { status: 400 })
    }

    if (!amount || typeof amount !== 'number' || amount <= 0) {
      return NextResponse.json({ error: 'Le montant doit être un nombre positif' }, { status: 400 })
    }

    if (!period || !['monthly', 'quarterly', 'yearly', 'custom'].includes(period)) {
      return NextResponse.json({ error: 'Période invalide' }, { status: 400 })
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

    // Calculer la date de fin automatiquement si ce n'est pas custom
    let calculatedEndDate = endDate ? new Date(endDate) : null

    if (period !== 'custom') {
      const start = new Date(startDate)
      switch (period) {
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

    const budget = await prisma.budget.create({
      data: {
        name: name.trim(),
        amount,
        period,
        startDate: new Date(startDate),
        endDate: calculatedEndDate,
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

    return NextResponse.json(budget, { status: 201 })
  } catch (error) {
    console.error('Erreur lors de la création du budget:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
