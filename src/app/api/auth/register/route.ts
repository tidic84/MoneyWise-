import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'

export async function POST(request: NextRequest) {
  try {
    const { name, email, password } = await request.json()

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: 'Tous les champs sont requis' },
        { status: 400 }
      )
    }

    // Vérifier si l'utilisateur existe déjà
    const existingUser = await prisma.user.findUnique({
      where: { email }
    })

    if (existingUser) {
      return NextResponse.json(
        { error: 'Un utilisateur avec cet email existe déjà' },
        { status: 400 }
      )
    }

    // Hasher le mot de passe
    const hashedPassword = await bcrypt.hash(password, 12)

    // Créer l'utilisateur
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
      }
    })

    // Créer un compte bancaire par défaut
    await prisma.bankAccount.create({
      data: {
        name: 'Compte principal',
        balance: 0,
        currency: 'EUR',
        isDefault: true,
        userId: user.id
      }
    })

    // Créer des catégories par défaut
    const defaultCategories = [
      { name: 'Alimentation', color: '#EF4444', icon: '🍕' },
      { name: 'Transport', color: '#3B82F6', icon: '🚗' },
      { name: 'Logement', color: '#10B981', icon: '🏠' },
      { name: 'Loisirs', color: '#F59E0B', icon: '🎬' },
      { name: 'Santé', color: '#8B5CF6', icon: '⚕️' },
      { name: 'Shopping', color: '#EC4899', icon: '🛍️' },
      { name: 'Revenus', color: '#059669', icon: '💰' },
    ]

    await prisma.category.createMany({
      data: defaultCategories.map(cat => ({
        ...cat,
        userId: user.id
      }))
    })

    return NextResponse.json(
      { message: 'Utilisateur créé avec succès' },
      { status: 201 }
    )
  } catch (error) {
    console.error('Erreur lors de la création de l\'utilisateur:', error)
    return NextResponse.json(
      { error: 'Erreur interne du serveur' },
      { status: 500 }
    )
  }
}
