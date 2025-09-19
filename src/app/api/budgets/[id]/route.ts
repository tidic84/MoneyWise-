import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// GET - Récupérer un budget spécifique avec ses détails
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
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

    const budget = await prisma.budget.findFirst({
      where: { 
        id: params.id,
        userId: user.id 
      },
      include: {
        category: true,
        bankAccount: true,
        transactions: {
          orderBy: { date: 'desc' }
        }
      }
    })

    if (!budget) {
      return NextResponse.json({ error: 'Budget introuvable' }, { status: 404 })
    }

    // Calculer les statistiques
    const spent = budget.transactions.reduce((sum, transaction) => {
      return sum + Math.abs(transaction.amount)
    }, 0)

    const remaining = budget.amount - spent
    const percentage = budget.amount > 0 ? (spent / budget.amount) * 100 : 0

    return NextResponse.json({
      ...budget,
      spent,
      remaining,
      percentage: Math.round(percentage * 100) / 100,
      isOverBudget: spent > budget.amount
    })
  } catch (error) {
    console.error('Erreur lors de la récupération du budget:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// PUT - Mettre à jour un budget
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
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

    const existingBudget = await prisma.budget.findFirst({
      where: { 
        id: params.id,
        userId: user.id 
      }
    })

    if (!existingBudget) {
      return NextResponse.json({ error: 'Budget introuvable' }, { status: 404 })
    }

    const body = await request.json()
    const { name, amount, period, startDate, endDate, currency, categoryId, bankAccountId } = body

    // Validation des données
    if (name !== undefined && (typeof name !== 'string' || name.trim().length === 0)) {
      return NextResponse.json({ error: 'Le nom du budget est requis' }, { status: 400 })
    }

    if (amount !== undefined && (typeof amount !== 'number' || amount <= 0)) {
      return NextResponse.json({ error: 'Le montant doit être un nombre positif' }, { status: 400 })
    }

    if (period !== undefined && !['monthly', 'quarterly', 'yearly', 'custom'].includes(period)) {
      return NextResponse.json({ error: 'Période invalide' }, { status: 400 })
    }

    // Vérifier la catégorie si fournie
    if (categoryId !== undefined && categoryId !== null) {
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
    if (bankAccountId !== undefined && bankAccountId !== null) {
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

    const updatedBudget = await prisma.budget.update({
      where: { id: params.id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(amount !== undefined && { amount }),
        ...(period !== undefined && { period }),
        ...(startDate !== undefined && { startDate: new Date(startDate) }),
        ...(endDate !== undefined && { endDate: endDate ? new Date(endDate) : null }),
        ...(currency !== undefined && { currency }),
        ...(categoryId !== undefined && { categoryId }),
        ...(bankAccountId !== undefined && { bankAccountId })
      },
      include: {
        category: true,
        bankAccount: true
      }
    })

    return NextResponse.json(updatedBudget)
  } catch (error) {
    console.error('Erreur lors de la mise à jour du budget:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// DELETE - Supprimer un budget
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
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

    const existingBudget = await prisma.budget.findFirst({
      where: { 
        id: params.id,
        userId: user.id 
      }
    })

    if (!existingBudget) {
      return NextResponse.json({ error: 'Budget introuvable' }, { status: 404 })
    }

    // Note: On ne supprime pas les transactions liées, on les dissocie simplement du budget
    await prisma.transaction.updateMany({
      where: { budgetId: params.id },
      data: { budgetId: null }
    })

    await prisma.budget.delete({
      where: { id: params.id }
    })

    return NextResponse.json({ message: 'Budget supprimé avec succès' })
  } catch (error) {
    console.error('Erreur lors de la suppression du budget:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
