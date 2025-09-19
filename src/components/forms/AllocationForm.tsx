'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'

interface Category {
  id: string
  name: string
  color: string
  icon?: string
}

interface BankAccount {
  id: string
  name: string
  balance: number
  currency: string
  isDefault: boolean
}

interface AllocationFormProps {
  onSubmit: (data: any) => Promise<void>
  onCancel: () => void
  initialData?: any
  isEditing?: boolean
}

export default function AllocationForm({ onSubmit, onCancel, initialData, isEditing = false }: AllocationFormProps) {
  const { data: session } = useSession()
  const [loading, setLoading] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([])

  const [formData, setFormData] = useState({
    name: initialData?.name || '',
    description: initialData?.description || '',
    amount: initialData?.amount || '',
    spent: initialData?.spent || '',
    type: initialData?.type || 'monthly',
    startDate: initialData?.startDate ? new Date(initialData.startDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
    endDate: initialData?.endDate ? new Date(initialData.endDate).toISOString().split('T')[0] : '',
    targetDate: initialData?.targetDate ? new Date(initialData.targetDate).toISOString().split('T')[0] : '',
    currency: initialData?.currency || 'EUR',
    categoryId: initialData?.categoryId || '',
    bankAccountId: initialData?.bankAccountId || '',
    completed: initialData?.completed || false
  })

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [categoriesRes, accountsRes] = await Promise.all([
          fetch('/api/categories'),
          fetch('/api/bank-accounts')
        ])

        if (categoriesRes.ok && accountsRes.ok) {
          const categoriesData = await categoriesRes.json()
          const accountsData = await accountsRes.json()

          setCategories(categoriesData)
          setBankAccounts(accountsData)
        }
      } catch (error) {
        console.error('Erreur lors du chargement des données:', error)
      }
    }

    if (session) {
      fetchData()
    }
  }, [session])

  // Calculer automatiquement la date de fin selon le type
  useEffect(() => {
    if (formData.type !== 'onetime' && formData.startDate) {
      const start = new Date(formData.startDate)
      let endDate: Date

      switch (formData.type) {
        case 'monthly':
          endDate = new Date(start.getFullYear(), start.getMonth() + 1, 0)
          break
        case 'quarterly':
          endDate = new Date(start.getFullYear(), start.getMonth() + 3, 0)
          break
        case 'yearly':
          endDate = new Date(start.getFullYear() + 1, start.getMonth(), 0)
          break
        default:
          return
      }

      setFormData(prev => ({
        ...prev,
        endDate: endDate.toISOString().split('T')[0]
      }))
    }
  }, [formData.type, formData.startDate])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const submitData = {
        ...formData,
        amount: parseFloat(formData.amount as string),
        categoryId: formData.categoryId || null,
        bankAccountId: formData.bankAccountId || null,
        endDate: formData.endDate || null,
        targetDate: formData.targetDate || null
      }

      await onSubmit(submitData)
    } catch (error) {
      console.error('Erreur lors de la soumission:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target
    
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked
      setFormData(prev => ({ ...prev, [name]: checked }))
    } else {
      setFormData(prev => ({ ...prev, [name]: value }))
    }
  }

  const isRecurring = ['monthly', 'quarterly', 'yearly'].includes(formData.type)

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            {isEditing ? 'Modifier l\'allocation' : 'Nouvelle allocation d\'argent'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Nom */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nom de l'allocation *
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className="input"
                placeholder="Ex: Budget Alimentation, Vacances été..."
                required
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description
              </label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                className="input"
                placeholder="Description optionnelle"
                rows={2}
              />
            </div>

            {/* Montant */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Montant alloué (€) *
              </label>
              <input
                type="number"
                name="amount"
                value={formData.amount}
                onChange={handleChange}
                className="input"
                placeholder="0.00"
                step="0.01"
                min="0"
                required
              />
            </div>

            {/* Montant dépensé (seulement en édition) */}
            {isEditing && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Montant dépensé (€)
                </label>
                <input
                  type="number"
                  name="spent"
                  value={formData.spent}
                  onChange={handleChange}
                  className="input"
                  placeholder="0.00"
                  step="0.01"
                  min="0"
                  max={formData.amount}
                />
                <p className="text-xs text-gray-500 mt-1">
                  Ajustez manuellement le montant dépensé si nécessaire
                </p>
              </div>
            )}

            {/* Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Type d'allocation *
              </label>
              <select
                name="type"
                value={formData.type}
                onChange={handleChange}
                className="input"
                required
              >
                <option value="monthly">Budget mensuel</option>
                <option value="quarterly">Budget trimestriel</option>
                <option value="yearly">Budget annuel</option>
                <option value="onetime">Allocation ponctuelle</option>
              </select>
              <p className="text-xs text-gray-500 mt-1">
                {isRecurring 
                  ? 'Budget récurrent avec suivi des dépenses' 
                  : 'Réservation d\'argent pour un objectif spécifique'
                }
              </p>
            </div>

            {/* Date de début */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date de début *
              </label>
              <input
                type="date"
                name="startDate"
                value={formData.startDate}
                onChange={handleChange}
                className="input"
                required
              />
            </div>

            {/* Date de fin (pour budgets récurrents) */}
            {isRecurring && formData.endDate && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Date de fin (automatique)
                </label>
                <input
                  type="date"
                  value={formData.endDate}
                  className="input bg-gray-50"
                  readOnly
                />
              </div>
            )}

            {/* Date cible (pour allocations ponctuelles) */}
            {formData.type === 'onetime' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Date cible (optionnelle)
                </label>
                <input
                  type="date"
                  name="targetDate"
                  value={formData.targetDate}
                  onChange={handleChange}
                  className="input"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Quand prévoyez-vous d'utiliser cet argent ?
                </p>
              </div>
            )}

            {/* Catégorie */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Catégorie
              </label>
              <select
                name="categoryId"
                value={formData.categoryId}
                onChange={handleChange}
                className="input"
              >
                <option value="">
                  {isRecurring ? 'Toutes les catégories' : 'Aucune catégorie'}
                </option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.icon ? `${category.icon} ` : ''}{category.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Compte bancaire */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Compte bancaire
              </label>
              <select
                name="bankAccountId"
                value={formData.bankAccountId}
                onChange={handleChange}
                className="input"
              >
                <option value="">Tous les comptes</option>
                {bankAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name} ({account.balance.toFixed(2)} {account.currency})
                  </option>
                ))}
              </select>
            </div>

            {/* Statut complété (seulement pour allocations ponctuelles en édition) */}
            {isEditing && formData.type === 'onetime' && (
              <div>
                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    name="completed"
                    checked={formData.completed}
                    onChange={handleChange}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="text-sm font-medium text-gray-700">
                    Allocation terminée
                  </span>
                </label>
                <p className="text-xs text-gray-500 mt-1">
                  Cochez si vous avez utilisé cet argent réservé
                </p>
              </div>
            )}

            {/* Devise */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Devise *
              </label>
              <select
                name="currency"
                value={formData.currency}
                onChange={handleChange}
                className="input"
                required
              >
                <option value="EUR">EUR (€)</option>
                <option value="USD">USD ($)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>

            {/* Boutons */}
            <div className="flex gap-3 pt-4">
              <button
                type="button"
                onClick={onCancel}
                className="btn-secondary flex-1"
                disabled={loading}
              >
                Annuler
              </button>
              <button
                type="submit"
                className="btn-primary flex-1"
                disabled={loading}
              >
                {loading ? 'En cours...' : (isEditing ? 'Modifier' : 'Créer')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
