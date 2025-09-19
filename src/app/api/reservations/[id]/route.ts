import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// GET - Récupérer une réservation spécifique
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

    const reservation = await prisma.reservation.findFirst({
      where: { 
        id: params.id,
        userId: user.id 
      }
    })

    if (!reservation) {
      return NextResponse.json({ error: 'Réservation introuvable' }, { status: 404 })
    }

    return NextResponse.json(reservation)
  } catch (error) {
    console.error('Erreur lors de la récupération de la réservation:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// PUT - Mettre à jour une réservation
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

    const existingReservation = await prisma.reservation.findFirst({
      where: { 
        id: params.id,
        userId: user.id 
      }
    })

    if (!existingReservation) {
      return NextResponse.json({ error: 'Réservation introuvable' }, { status: 404 })
    }

    const body = await request.json()
    const { name, description, amount, targetDate, completed } = body

    // Validation des données
    if (name !== undefined && (typeof name !== 'string' || name.trim().length === 0)) {
      return NextResponse.json({ error: 'Le nom de la réservation est requis' }, { status: 400 })
    }

    if (amount !== undefined && (typeof amount !== 'number' || amount <= 0)) {
      return NextResponse.json({ error: 'Le montant doit être un nombre positif' }, { status: 400 })
    }

    const updatedReservation = await prisma.reservation.update({
      where: { id: params.id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(description !== undefined && { description: description?.trim() || null }),
        ...(amount !== undefined && { amount }),
        ...(targetDate !== undefined && { targetDate: targetDate ? new Date(targetDate) : null }),
        ...(completed !== undefined && { completed })
      }
    })

    return NextResponse.json(updatedReservation)
  } catch (error) {
    console.error('Erreur lors de la mise à jour de la réservation:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// DELETE - Supprimer une réservation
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

    const existingReservation = await prisma.reservation.findFirst({
      where: { 
        id: params.id,
        userId: user.id 
      }
    })

    if (!existingReservation) {
      return NextResponse.json({ error: 'Réservation introuvable' }, { status: 404 })
    }

    await prisma.reservation.delete({
      where: { id: params.id }
    })

    return NextResponse.json({ message: 'Réservation supprimée avec succès' })
  } catch (error) {
    console.error('Erreur lors de la suppression de la réservation:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
