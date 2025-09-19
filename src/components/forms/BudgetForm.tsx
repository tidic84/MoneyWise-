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

interface BudgetFormProps {
  onSubmit: (data: any) => Promise<void>
  onCancel: () => void
  initialData?: any
  isEditing?: boolean
}

export default function BudgetForm({ onSubmit, onCancel, initialData, isEditing = false }: BudgetFormProps) {
  const { data: session } = useSession()
  const [loading, setLoading] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([])

  const [formData, setFormData] = useState({
    name: initialData?.name || '',
    amount: initialData?.amount || '',
    period: initialData?.period || 'monthly',
    startDate: initialData?.startDate ? new Date(initialData.startDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
    endDate: initialData?.endDate ? new Date(initialData.endDate).toISOString().split('T')[0] : '',
    currency: initialData?.currency || 'EUR',
    categoryId: initialData?.categoryId || '',
    bankAccountId: initialData?.bankAccountId || ''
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

  // Calculer automatiquement la date de fin selon la période
  useEffect(() => {
    if (formData.period !== 'custom' && formData.startDate) {
      const start = new Date(formData.startDate)
      let endDate: Date

      switch (formData.period) {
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
  }, [formData.period, formData.startDate])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const submitData = {
        ...formData,
        amount: parseFloat(formData.amount as string),
        categoryId: formData.categoryId || null,
        bankAccountId: formData.bankAccountId || null,
        endDate: formData.endDate || null
      }

      await onSubmit({
        ...formData,
        amount: parseFloat(formData.amount as string),
        categoryId: formData.categoryId || null,
        bankAccountId: formData.bankAccountId || null,
        endDate: formData.endDate || null
      })
    } catch (error) {
      console.error('Erreur lors de la soumission:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            {isEditing ? 'Modifier le budget' : 'Nouveau budget'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Nom */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nom du budget *
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className="input"
                placeholder="Ex: Budget Alimentation"
                required
              />
            </div>

            {/* Montant */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Montant budgeté (€) *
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


            {/* Période */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Période *
              </label>
              <select
                name="period"
                value={formData.period}
                onChange={handleChange}
                className="input"
                required
              >
                <option value="monthly">Mensuel</option>
                <option value="quarterly">Trimestriel</option>
                <option value="yearly">Annuel</option>
                <option value="custom">Personnalisé</option>
              </select>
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

            {/* Date de fin (seulement pour custom) */}
            {formData.period === 'custom' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Date de fin
                </label>
                <input
                  type="date"
                  name="endDate"
                  value={formData.endDate}
                  onChange={handleChange}
                  className="input"
                />
              </div>
            )}

            {/* Date de fin automatique (lecture seule pour les autres périodes) */}
            {formData.period !== 'custom' && formData.endDate && (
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
                <option value="">Toutes les catégories</option>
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
