import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// GET - Récupérer tous les comptes bancaires de l'utilisateur
export async function GET() {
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

    const bankAccounts = await prisma.bankAccount.findMany({
      where: { userId: user.id },
      orderBy: [
        { isDefault: 'desc' },
        { createdAt: 'asc' }
      ]
    })

    return NextResponse.json(bankAccounts)
  } catch (error) {
    console.error('Erreur lors de la récupération des comptes:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// POST - Créer un nouveau compte bancaire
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
    const { name, balance = 0, currency = 'EUR', isDefault = false } = body

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return NextResponse.json({ error: 'Le nom du compte est requis' }, { status: 400 })
    }

    if (typeof balance !== 'number' || balance < 0) {
      return NextResponse.json({ error: 'Le solde doit être un nombre positif' }, { status: 400 })
    }

    // Si c'est le compte par défaut, désactiver les autres comptes par défaut
    if (isDefault) {
      await prisma.bankAccount.updateMany({
        where: { userId: user.id, isDefault: true },
        data: { isDefault: false }
      })
    }

    // Si c'est le premier compte, le marquer comme défaut automatiquement
    const existingAccountsCount = await prisma.bankAccount.count({
      where: { userId: user.id }
    })

    const shouldBeDefault = isDefault || existingAccountsCount === 0

    const bankAccount = await prisma.bankAccount.create({
      data: {
        name: name.trim(),
        balance,
        currency,
        isDefault: shouldBeDefault,
        userId: user.id
      }
    })

    return NextResponse.json(bankAccount, { status: 201 })
  } catch (error) {
    console.error('Erreur lors de la création du compte:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
