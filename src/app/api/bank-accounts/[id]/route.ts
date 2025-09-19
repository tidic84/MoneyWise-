import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// GET - Récupérer un compte bancaire spécifique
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

    const bankAccount = await prisma.bankAccount.findFirst({
      where: { 
        id: params.id,
        userId: user.id 
      }
    })

    if (!bankAccount) {
      return NextResponse.json({ error: 'Compte introuvable' }, { status: 404 })
    }

    return NextResponse.json(bankAccount)
  } catch (error) {
    console.error('Erreur lors de la récupération du compte:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// PUT - Mettre à jour un compte bancaire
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

    const existingAccount = await prisma.bankAccount.findFirst({
      where: { 
        id: params.id,
        userId: user.id 
      }
    })

    if (!existingAccount) {
      return NextResponse.json({ error: 'Compte introuvable' }, { status: 404 })
    }

    const body = await request.json()
    const { name, balance, currency, isDefault } = body

    // Validation des données
    if (name !== undefined && (typeof name !== 'string' || name.trim().length === 0)) {
      return NextResponse.json({ error: 'Le nom du compte est requis' }, { status: 400 })
    }

    if (balance !== undefined && (typeof balance !== 'number' || balance < 0)) {
      return NextResponse.json({ error: 'Le solde doit être un nombre positif' }, { status: 400 })
    }

    // Si on définit ce compte comme défaut, désactiver les autres
    if (isDefault === true) {
      await prisma.bankAccount.updateMany({
        where: { 
          userId: user.id, 
          isDefault: true,
          id: { not: params.id }
        },
        data: { isDefault: false }
      })
    }

    const updatedAccount = await prisma.bankAccount.update({
      where: { id: params.id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(balance !== undefined && { balance }),
        ...(currency !== undefined && { currency }),
        ...(isDefault !== undefined && { isDefault })
      }
    })

    return NextResponse.json(updatedAccount)
  } catch (error) {
    console.error('Erreur lors de la mise à jour du compte:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// DELETE - Supprimer un compte bancaire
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

    const existingAccount = await prisma.bankAccount.findFirst({
      where: { 
        id: params.id,
        userId: user.id 
      }
    })

    if (!existingAccount) {
      return NextResponse.json({ error: 'Compte introuvable' }, { status: 404 })
    }

    // Vérifier s'il y a des transactions liées
    const transactionCount = await prisma.transaction.count({
      where: { bankAccountId: params.id }
    })

    if (transactionCount > 0) {
      return NextResponse.json({ 
        error: 'Impossible de supprimer un compte avec des transactions existantes' 
      }, { status: 400 })
    }

    await prisma.bankAccount.delete({
      where: { id: params.id }
    })

    // Si c'était le compte par défaut, définir un autre comme défaut
    if (existingAccount.isDefault) {
      const firstAccount = await prisma.bankAccount.findFirst({
        where: { userId: user.id },
        orderBy: { createdAt: 'asc' }
      })

      if (firstAccount) {
        await prisma.bankAccount.update({
          where: { id: firstAccount.id },
          data: { isDefault: true }
        })
      }
    }

    return NextResponse.json({ message: 'Compte supprimé avec succès' })
  } catch (error) {
    console.error('Erreur lors de la suppression du compte:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
