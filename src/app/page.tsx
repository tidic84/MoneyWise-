'use client'

import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import Link from 'next/link'

export default function HomePage() {
  const { data: session, status } = useSession()
  const router = useRouter()

  useEffect(() => {
    if (status === 'authenticated') {
      router.push('/dashboard')
    }
  }, [status, router])

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Chargement...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          Manage Money
        </h1>
        <p className="text-xl text-gray-600 mb-8">
          Votre assistant personnel de gestion financière
        </p>
        
        <div className="max-w-4xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="card">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Budget Personnel
              </h3>
              <p className="text-gray-600">
                Définissez et suivez vos budgets par catégorie avec flexibilité
              </p>
            </div>
            
            <div className="card">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Réservations d'Argent
              </h3>
              <p className="text-gray-600">
                Réservez de l'argent pour vos dépenses futures (essence, vacances...)
              </p>
            </div>
            
            <div className="card">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Graphiques Détaillés
              </h3>
              <p className="text-gray-600">
                Visualisez vos finances avec des graphiques en secteurs et évolution temporelle
              </p>
            </div>
          </div>
          
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/auth/signup" className="btn-primary px-6 py-3 text-lg">
                Créer un compte
              </Link>
              <Link href="/auth/signin" className="btn-secondary px-6 py-3 text-lg">
                Se connecter
              </Link>
            </div>
            <p className="text-sm text-gray-500">
              Gérez votre argent simplement • Comptes multiples • Support EUR/USD
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
