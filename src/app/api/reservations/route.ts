import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// GET - Récupérer toutes les réservations de l'utilisateur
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
    const completed = searchParams.get('completed')
    const limit = searchParams.get('limit')
    const offset = searchParams.get('offset')

    const whereClause: any = {
      userId: user.id
    }

    if (completed !== null) {
      whereClause.completed = completed === 'true'
    }

    const reservations = await prisma.reservation.findMany({
      where: whereClause,
      orderBy: [
        { completed: 'asc' },
        { targetDate: 'asc' },
        { createdAt: 'desc' }
      ],
      ...(limit && { take: parseInt(limit) }),
      ...(offset && { skip: parseInt(offset) })
    })

    // Compter le total pour la pagination
    const total = await prisma.reservation.count({
      where: whereClause
    })

    // Calculer les totaux
    const totalReserved = await prisma.reservation.aggregate({
      where: { userId: user.id, completed: false },
      _sum: { amount: true }
    })

    const totalCompleted = await prisma.reservation.aggregate({
      where: { userId: user.id, completed: true },
      _sum: { amount: true }
    })

    return NextResponse.json({
      reservations,
      total,
      summary: {
        totalReserved: totalReserved._sum.amount || 0,
        totalCompleted: totalCompleted._sum.amount || 0,
        activeCount: reservations.filter(r => !r.completed).length
      },
      limit: limit ? parseInt(limit) : null,
      offset: offset ? parseInt(offset) : 0
    })
  } catch (error) {
    console.error('Erreur lors de la récupération des réservations:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// POST - Créer une nouvelle réservation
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
    const { name, description, amount, targetDate } = body

    // Validation des données
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return NextResponse.json({ error: 'Le nom de la réservation est requis' }, { status: 400 })
    }

    if (!amount || typeof amount !== 'number' || amount <= 0) {
      return NextResponse.json({ error: 'Le montant doit être un nombre positif' }, { status: 400 })
    }

    const reservation = await prisma.reservation.create({
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        amount,
        targetDate: targetDate ? new Date(targetDate) : null,
        userId: user.id
      }
    })

    return NextResponse.json(reservation, { status: 201 })
  } catch (error) {
    console.error('Erreur lors de la création de la réservation:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
