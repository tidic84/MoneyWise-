import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// GET - Récupérer une transaction spécifique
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

    const transaction = await prisma.transaction.findFirst({
      where: { 
        id: params.id,
        userId: user.id 
      },
      include: {
        category: true,
        bankAccount: true,
        budget: true
      }
    })

    if (!transaction) {
      return NextResponse.json({ error: 'Transaction introuvable' }, { status: 404 })
    }

    return NextResponse.json(transaction)
  } catch (error) {
    console.error('Erreur lors de la récupération de la transaction:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// PUT - Mettre à jour une transaction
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

    const existingTransaction = await prisma.transaction.findFirst({
      where: { 
        id: params.id,
        userId: user.id 
      }
    })

    if (!existingTransaction) {
      return NextResponse.json({ error: 'Transaction introuvable' }, { status: 404 })
    }

    const body = await request.json()
    const { description, amount, type, date, categoryId, bankAccountId, budgetId } = body

    // Validation des données
    if (description !== undefined && (typeof description !== 'string' || description.trim().length === 0)) {
      return NextResponse.json({ error: 'La description est requise' }, { status: 400 })
    }

    if (amount !== undefined && typeof amount !== 'number') {
      return NextResponse.json({ error: 'Le montant doit être un nombre' }, { status: 400 })
    }

    if (type !== undefined && (type !== 'income' && type !== 'expense')) {
      return NextResponse.json({ error: 'Le type doit être "income" ou "expense"' }, { status: 400 })
    }

    // Vérifier le compte bancaire si changé
    if (bankAccountId !== undefined) {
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

    // Vérifier le budget si fourni
    if (budgetId !== undefined && budgetId !== null) {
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

    const result = await prisma.$transaction(async (tx) => {
      // Calculer les changements de solde
      const oldAmount = existingTransaction.amount
      const oldBankAccountId = existingTransaction.bankAccountId
      
      const newType = type || existingTransaction.type
      const newAmount = amount !== undefined 
        ? (newType === 'expense' ? -Math.abs(amount) : Math.abs(amount))
        : existingTransaction.amount
      const newBankAccountId = bankAccountId || existingTransaction.bankAccountId

      // Annuler l'ancien impact sur le solde
      await tx.bankAccount.update({
        where: { id: oldBankAccountId },
        data: {
          balance: {
            decrement: oldAmount
          }
        }
      })

      // Appliquer le nouvel impact sur le solde
      await tx.bankAccount.update({
        where: { id: newBankAccountId },
        data: {
          balance: {
            increment: newAmount
          }
        }
      })

      // Mettre à jour la transaction
      const updatedTransaction = await tx.transaction.update({
        where: { id: params.id },
        data: {
          ...(description !== undefined && { description: description.trim() }),
          ...(amount !== undefined && { amount: newAmount }),
          ...(type !== undefined && { type }),
          ...(date !== undefined && { date: new Date(date) }),
          ...(categoryId !== undefined && { categoryId }),
          ...(bankAccountId !== undefined && { bankAccountId }),
          ...(budgetId !== undefined && { budgetId })
        },
        include: {
          category: true,
          bankAccount: true,
          budget: true
        }
      })

      return updatedTransaction
    })

    return NextResponse.json(result)
  } catch (error) {
    console.error('Erreur lors de la mise à jour de la transaction:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// DELETE - Supprimer une transaction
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

    const existingTransaction = await prisma.transaction.findFirst({
      where: { 
        id: params.id,
        userId: user.id 
      }
    })

    if (!existingTransaction) {
      return NextResponse.json({ error: 'Transaction introuvable' }, { status: 404 })
    }

    const result = await prisma.$transaction(async (tx) => {
      let balanceChange = 0

      if (existingTransaction.type === 'expense' && existingTransaction.budgetId) {
        // Si la transaction utilisait un budget, calculer l'impact réel sur le compte
        const budget = await tx.budget.findUnique({
          where: { id: existingTransaction.budgetId }
        })

        if (budget) {
          // Calculer le total dépensé AVEC cette transaction
          const currentSpent = await tx.transaction.aggregate({
            where: {
              budgetId: existingTransaction.budgetId,
              type: 'expense'
            },
            _sum: { amount: true }
          })

          const totalWithTransaction = Math.abs(currentSpent._sum.amount || 0)
          const totalWithoutTransaction = totalWithTransaction - Math.abs(existingTransaction.amount)
          
          // Calculer les dépassements avant et après suppression
          const overSpentWith = Math.max(0, totalWithTransaction - budget.amount)
          const overSpentWithout = Math.max(0, totalWithoutTransaction - budget.amount)
          
          // La différence de dépassement est ce qu'on remet au compte
          balanceChange = overSpentWith - overSpentWithout
        } else {
          // Si le budget n'existe plus, traiter comme une transaction normale
          balanceChange = -existingTransaction.amount
        }
      } else if (existingTransaction.type === 'expense') {
        // Dépense sans budget, remettre au compte
        balanceChange = -existingTransaction.amount
      } else {
        // Revenu, enlever du compte
        balanceChange = -existingTransaction.amount
      }

      // Mettre à jour le solde du compte seulement si nécessaire
      if (balanceChange !== 0) {
        await tx.bankAccount.update({
          where: { id: existingTransaction.bankAccountId },
          data: {
            balance: {
              increment: balanceChange
            }
          }
        })
      }

      // Supprimer la transaction
      await tx.transaction.delete({
        where: { id: params.id }
      })
    })

    return NextResponse.json({ message: 'Transaction supprimée avec succès' })
  } catch (error) {
    console.error('Erreur lors de la suppression de la transaction:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
