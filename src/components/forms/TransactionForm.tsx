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

interface Budget {
  id: string
  name: string
  amount: number
  category: Category | null
}

interface TransactionFormProps {
  onSubmit: (data: any) => Promise<void>
  onCancel: () => void
  onDelete?: () => Promise<void>
  initialData?: any
  isEditing?: boolean
}

export default function TransactionForm({ onSubmit, onCancel, onDelete, initialData, isEditing = false }: TransactionFormProps) {
  const { data: session } = useSession()
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([])
  const [budgets, setBudgets] = useState<Budget[]>([])

  const [formData, setFormData] = useState({
    description: initialData?.description || '',
    amount: initialData?.amount ? Math.abs(initialData.amount) : '',
    type: initialData?.type || 'expense',
    date: initialData?.date ? new Date(initialData.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
    categoryId: initialData?.categoryId || '',
    bankAccountId: initialData?.bankAccountId || '',
    budgetId: initialData?.budgetId || ''
  })

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [categoriesRes, accountsRes, budgetsRes] = await Promise.all([
          fetch('/api/categories'),
          fetch('/api/bank-accounts'),
          fetch('/api/budgets')
        ])

        if (categoriesRes.ok && accountsRes.ok && budgetsRes.ok) {
          const categoriesData = await categoriesRes.json()
          const accountsData = await accountsRes.json()
          const budgetsData = await budgetsRes.json()

          setCategories(categoriesData)
          setBankAccounts(accountsData)
          setBudgets(budgetsData)

          // Si pas de compte sélectionné, prendre le compte par défaut
          if (!formData.bankAccountId && accountsData.length > 0) {
            const defaultAccount = accountsData.find((acc: BankAccount) => acc.isDefault) || accountsData[0]
            setFormData(prev => ({ ...prev, bankAccountId: defaultAccount.id }))
          }
        }
      } catch (error) {
        console.error('Erreur lors du chargement des données:', error)
      }
    }

    if (session) {
      fetchData()
    }
  }, [session])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      await onSubmit({
        ...formData,
        amount: parseFloat(formData.amount as string),
        categoryId: formData.categoryId || null,
        budgetId: formData.budgetId || null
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

  const handleDelete = async () => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette transaction ? Cette action est irréversible.')) {
      return
    }

    setDeleting(true)
    try {
      if (onDelete) {
        await onDelete()
      }
    } catch (error) {
      console.error('Erreur lors de la suppression:', error)
    } finally {
      setDeleting(false)
    }
  }

  // Filtrer les budgets selon la catégorie sélectionnée et le type de transaction
  const filteredBudgets = budgets.filter(budget => {
    // Seulement pour les dépenses
    if (formData.type !== 'expense') return false
    
    // Filtrer par catégorie si une catégorie est sélectionnée
    if (formData.categoryId && budget.category && budget.category.id !== formData.categoryId) {
      return false
    }
    
    // Afficher tous les budgets actifs
    return true
  })

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            {isEditing ? 'Modifier la transaction' : 'Nouvelle transaction'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description *
              </label>
              <input
                type="text"
                name="description"
                value={formData.description}
                onChange={handleChange}
                className="input"
                placeholder="Ex: Courses au supermarché"
                required
              />
            </div>

            {/* Montant */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Montant (€) *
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

            {/* Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Type *
              </label>
              <select
                name="type"
                value={formData.type}
                onChange={handleChange}
                className="input"
                required
              >
                <option value="expense">Dépense</option>
                <option value="income">Revenu</option>
              </select>
            </div>

            {/* Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date *
              </label>
              <input
                type="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
                className="input"
                required
              />
            </div>

            {/* Compte bancaire */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Compte bancaire *
              </label>
              <select
                name="bankAccountId"
                value={formData.bankAccountId}
                onChange={handleChange}
                className="input"
                required
              >
                <option value="">Sélectionner un compte</option>
                {bankAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name} ({account.balance.toFixed(2)} {account.currency})
                  </option>
                ))}
              </select>
            </div>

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
                <option value="">Aucune catégorie</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.icon ? `${category.icon} ` : ''}{category.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Budget (seulement pour les dépenses) */}
            {formData.type === 'expense' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Budget (optionnel)
                </label>
                <select
                  name="budgetId"
                  value={formData.budgetId}
                  onChange={handleChange}
                  className="input"
                >
                  <option value="">Pas de budget - déduit de l'argent disponible</option>
                  {filteredBudgets.map((budget) => {
                    const spent = budget.spent || 0
                    const remaining = budget.amount - spent
                    const isOverBudget = spent >= budget.amount
                    
                    return (
                      <option key={budget.id} value={budget.id}>
                        {budget.name} - {remaining.toFixed(2)}€ restant{isOverBudget ? ' (DÉPASSÉ)' : ''}
                      </option>
                    )
                  })}
                </select>
                <p className="text-xs text-gray-500 mt-1">
                  Si vous choisissez un budget, la dépense sera imputée sur ce budget. 
                  Si le budget est dépassé, l'excédent sera déduit de l'argent disponible.
                </p>
              </div>
            )}

            {/* Boutons */}
            <div className="flex gap-3 pt-4">
              <button
                type="button"
                onClick={onCancel}
                className="btn-secondary flex-1"
                disabled={loading || deleting}
              >
                Annuler
              </button>
              
              {isEditing && onDelete && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="btn-danger"
                  disabled={loading || deleting}
                >
                  {deleting ? 'Suppression...' : '🗑️'}
                </button>
              )}
              
              <button
                type="submit"
                className="btn-primary flex-1"
                disabled={loading || deleting}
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
