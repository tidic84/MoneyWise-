import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// GET - Récupérer une catégorie spécifique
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

    const category = await prisma.category.findFirst({
      where: { 
        id: params.id,
        userId: user.id 
      },
      include: {
        _count: {
          select: {
            transactions: true,
            budgets: true
          }
        }
      }
    })

    if (!category) {
      return NextResponse.json({ error: 'Catégorie introuvable' }, { status: 404 })
    }

    return NextResponse.json(category)
  } catch (error) {
    console.error('Erreur lors de la récupération de la catégorie:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// PUT - Mettre à jour une catégorie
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

    const existingCategory = await prisma.category.findFirst({
      where: { 
        id: params.id,
        userId: user.id 
      }
    })

    if (!existingCategory) {
      return NextResponse.json({ error: 'Catégorie introuvable' }, { status: 404 })
    }

    const body = await request.json()
    const { name, color, icon } = body

    // Validation des données
    if (name !== undefined && (typeof name !== 'string' || name.trim().length === 0)) {
      return NextResponse.json({ error: 'Le nom de la catégorie est requis' }, { status: 400 })
    }

    // Vérifier l'unicité du nom si on le change
    if (name && name.trim() !== existingCategory.name) {
      const duplicateCategory = await prisma.category.findFirst({
        where: {
          userId: user.id,
          name: name.trim(),
          id: { not: params.id }
        }
      })

      if (duplicateCategory) {
        return NextResponse.json({ error: 'Une catégorie avec ce nom existe déjà' }, { status: 400 })
      }
    }

    const updatedCategory = await prisma.category.update({
      where: { id: params.id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(color !== undefined && { color }),
        ...(icon !== undefined && { icon })
      }
    })

    return NextResponse.json(updatedCategory)
  } catch (error) {
    console.error('Erreur lors de la mise à jour de la catégorie:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// DELETE - Supprimer une catégorie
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

    const existingCategory = await prisma.category.findFirst({
      where: { 
        id: params.id,
        userId: user.id 
      }
    })

    if (!existingCategory) {
      return NextResponse.json({ error: 'Catégorie introuvable' }, { status: 404 })
    }

    // Vérifier s'il y a des transactions ou budgets liés
    const relatedCount = await prisma.category.findUnique({
      where: { id: params.id },
      include: {
        _count: {
          select: {
            transactions: true,
            budgets: true
          }
        }
      }
    })

    if (relatedCount && (relatedCount._count.transactions > 0 || relatedCount._count.budgets > 0)) {
      return NextResponse.json({ 
        error: 'Impossible de supprimer une catégorie utilisée par des transactions ou budgets' 
      }, { status: 400 })
    }

    await prisma.category.delete({
      where: { id: params.id }
    })

    return NextResponse.json({ message: 'Catégorie supprimée avec succès' })
  } catch (error) {
    console.error('Erreur lors de la suppression de la catégorie:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
