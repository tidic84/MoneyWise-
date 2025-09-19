import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// POST - Initialiser des données de démonstration pour un nouvel utilisateur
export async function POST() {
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

    // Vérifier si l'utilisateur a déjà des données
    const existingAccounts = await prisma.bankAccount.count({
      where: { userId: user.id }
    })

    if (existingAccounts > 0) {
      return NextResponse.json({ message: 'L\'utilisateur a déjà des données' })
    }

    // Initialiser les données en une transaction
    const result = await prisma.$transaction(async (tx) => {
      // Créer des catégories par défaut
      const categories = await Promise.all([
        tx.category.create({
          data: {
            name: 'Alimentation',
            color: '#EF4444',
            icon: '🍽️',
            userId: user.id
          }
        }),
        tx.category.create({
          data: {
            name: 'Transport',
            color: '#3B82F6',
            icon: '🚗',
            userId: user.id
          }
        }),
        tx.category.create({
          data: {
            name: 'Revenus',
            color: '#059669',
            icon: '💰',
            userId: user.id
          }
        }),
        tx.category.create({
          data: {
            name: 'Loisirs',
            color: '#8B5CF6',
            icon: '🎮',
            userId: user.id
          }
        }),
        tx.category.create({
          data: {
            name: 'Logement',
            color: '#F59E0B',
            icon: '🏠',
            userId: user.id
          }
        })
      ])

      // Créer des comptes bancaires
      const mainAccount = await tx.bankAccount.create({
        data: {
          name: 'Compte principal',
          balance: 2450.00,
          currency: 'EUR',
          isDefault: true,
          userId: user.id
        }
      })

      const savingsAccount = await tx.bankAccount.create({
        data: {
          name: 'Compte épargne',
          balance: 1200.00,
          currency: 'EUR',
          isDefault: false,
          userId: user.id
        }
      })

      // Créer des budgets
      const budgets = await Promise.all([
        tx.budget.create({
          data: {
            name: 'Budget Alimentation',
            amount: 400,
            period: 'monthly',
            startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
            endDate: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0),
            currency: 'EUR',
            userId: user.id,
            categoryId: categories[0].id, // Alimentation
            bankAccountId: mainAccount.id
          }
        }),
        tx.budget.create({
          data: {
            name: 'Budget Transport',
            amount: 200,
            period: 'monthly',
            startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
            endDate: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0),
            currency: 'EUR',
            userId: user.id,
            categoryId: categories[1].id, // Transport
            bankAccountId: mainAccount.id
          }
        })
      ])

      // Créer des transactions d'exemple
      const transactions = await Promise.all([
        tx.transaction.create({
          data: {
            description: 'Salaire septembre',
            amount: 2800.00,
            type: 'income',
            date: new Date(2024, 8, 1), // 1er septembre 2024
            userId: user.id,
            categoryId: categories[2].id, // Revenus
            bankAccountId: mainAccount.id
          }
        }),
        tx.transaction.create({
          data: {
            description: 'Courses Carrefour',
            amount: -85.50,
            type: 'expense',
            date: new Date(2024, 8, 15), // 15 septembre 2024
            userId: user.id,
            categoryId: categories[0].id, // Alimentation
            bankAccountId: mainAccount.id,
            budgetId: budgets[0].id
          }
        }),
        tx.transaction.create({
          data: {
            description: 'Essence Shell',
            amount: -65.00,
            type: 'expense',
            date: new Date(2024, 8, 14), // 14 septembre 2024
            userId: user.id,
            categoryId: categories[1].id, // Transport
            bankAccountId: mainAccount.id,
            budgetId: budgets[1].id
          }
        }),
        tx.transaction.create({
          data: {
            description: 'Restaurant',
            amount: -45.00,
            type: 'expense',
            date: new Date(2024, 8, 12), // 12 septembre 2024
            userId: user.id,
            categoryId: categories[0].id, // Alimentation
            bankAccountId: mainAccount.id,
            budgetId: budgets[0].id
          }
        })
      ])

      // Créer des réservations
      const reservations = await Promise.all([
        tx.reservation.create({
          data: {
            name: 'Essence prochain plein',
            description: 'Réservation pour le prochain plein d\'essence',
            amount: 30.00,
            targetDate: new Date(2024, 8, 30),
            userId: user.id
          }
        }),
        tx.reservation.create({
          data: {
            name: 'Vacances été',
            description: 'Économies pour les vacances d\'été 2025',
            amount: 800.00,
            targetDate: new Date(2025, 6, 1),
            userId: user.id
          }
        })
      ])

      return {
        categories: categories.length,
        bankAccounts: 2,
        budgets: budgets.length,
        transactions: transactions.length,
        reservations: reservations.length
      }
    })

    return NextResponse.json({
      message: 'Données d\'exemple initialisées avec succès',
      created: result
    }, { status: 201 })

  } catch (error) {
    console.error('Erreur lors de l\'initialisation des données:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
