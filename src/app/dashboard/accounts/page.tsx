'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'

interface BankAccount {
  id: string
  name: string
  balance: number
  currency: string
  isDefault: boolean
  createdAt: string
  updatedAt: string
}

interface BankAccountFormProps {
  onSubmit: (data: any) => Promise<void>
  onCancel: () => void
  initialData?: any
  isEditing?: boolean
}

function BankAccountForm({ onSubmit, onCancel, initialData, isEditing = false }: BankAccountFormProps) {
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    name: initialData?.name || '',
    balance: initialData?.balance || '',
    currency: initialData?.currency || 'EUR',
    isDefault: initialData?.isDefault || false
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      await onSubmit({
        ...formData,
        balance: parseFloat(formData.balance as string)
      })
    } catch (error) {
      console.error('Erreur lors de la soumission:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target
    
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked
      setFormData(prev => ({ ...prev, [name]: checked }))
    } else {
      setFormData(prev => ({ ...prev, [name]: value }))
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
        <div className="p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            {isEditing ? 'Modifier le compte' : 'Nouveau compte bancaire'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nom du compte *
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className="input"
                placeholder="Ex: Compte courant, Livret A..."
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Solde initial *
              </label>
              <input
                type="number"
                name="balance"
                value={formData.balance}
                onChange={handleChange}
                className="input"
                placeholder="0.00"
                step="0.01"
                required
              />
            </div>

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

            <div>
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  name="isDefault"
                  checked={formData.isDefault}
                  onChange={handleChange}
                  className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                />
                <span className="text-sm font-medium text-gray-700">
                  Compte par défaut
                </span>
              </label>
            </div>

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

export default function AccountsPage() {
  const { data: session } = useSession()
  const [accounts, setAccounts] = useState<BankAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null)

  useEffect(() => {
    const fetchAccounts = async () => {
      try {
        const response = await fetch('/api/bank-accounts')
        if (response.ok) {
          const data = await response.json()
          setAccounts(data)
        }
      } catch (error) {
        console.error('Erreur lors du chargement des comptes:', error)
      } finally {
        setLoading(false)
      }
    }

    if (session) {
      fetchAccounts()
    }
  }, [session])

  const handleAccountSubmit = async (data: any) => {
    try {
      const method = editingAccount ? 'PUT' : 'POST'
      const url = editingAccount ? `/api/bank-accounts/${editingAccount.id}` : '/api/bank-accounts'
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      })

      if (response.ok) {
        setShowForm(false)
        setEditingAccount(null)
        // Recharger les données
        const accountsResponse = await fetch('/api/bank-accounts')
        if (accountsResponse.ok) {
          const accountsData = await accountsResponse.json()
          setAccounts(accountsData)
        }
      } else {
        console.error('Erreur lors de la sauvegarde du compte')
      }
    } catch (error) {
      console.error('Erreur:', error)
    }
  }

  const handleDeleteAccount = async (accountId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce compte ?')) {
      return
    }

    try {
      const response = await fetch(`/api/bank-accounts/${accountId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        setAccounts(accounts.filter(acc => acc.id !== accountId))
      } else {
        const error = await response.json()
        alert(error.error || 'Erreur lors de la suppression')
      }
    } catch (error) {
      console.error('Erreur lors de la suppression:', error)
    }
  }

  const totalBalance = accounts.reduce((sum, account) => sum + account.balance, 0)

  if (loading) {
    return (
      <div className="px-4 py-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 py-6">
      <div className="mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Mes Comptes</h1>
            <p className="text-gray-600 mt-2">
              Gérez vos comptes bancaires et suivez vos soldes
            </p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="btn-primary mt-4 sm:mt-0"
          >
            + Nouveau compte
          </button>
        </div>
      </div>

      {/* Résumé */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="card">
          <h3 className="text-sm font-medium text-gray-500">Nombre de comptes</h3>
          <p className="text-2xl font-semibold text-gray-900">
            {accounts.length}
          </p>
        </div>
        
        <div className="card">
          <h3 className="text-sm font-medium text-gray-500">Solde total</h3>
          <p className="text-2xl font-semibold text-green-600">
            {totalBalance.toFixed(2)} €
          </p>
        </div>

        <div className="card">
          <h3 className="text-sm font-medium text-gray-500">Compte par défaut</h3>
          <p className="text-lg font-medium text-gray-900">
            {accounts.find(acc => acc.isDefault)?.name || 'Aucun'}
          </p>
        </div>
      </div>

      {/* Liste des comptes */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          Vos comptes bancaires
        </h3>
        
        {accounts.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <p className="mb-4">Aucun compte bancaire configuré</p>
            <button
              onClick={() => setShowForm(true)}
              className="btn-primary"
            >
              Créer votre premier compte
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {accounts.map((account) => (
              <div key={account.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                <div className="flex items-center space-x-4">
                  <div className={`w-3 h-3 rounded-full ${account.isDefault ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                  <div>
                    <h4 className="font-medium text-gray-900 flex items-center space-x-2">
                      <span>{account.name}</span>
                      {account.isDefault && (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          Par défaut
                        </span>
                      )}
                    </h4>
                    <p className="text-sm text-gray-500">
                      Créé le {new Date(account.createdAt).toLocaleDateString('fr-FR')}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center space-x-4">
                  <div className="text-right">
                    <p className={`text-lg font-semibold ${account.balance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {account.balance.toFixed(2)} {account.currency}
                    </p>
                  </div>
                  
                  <div className="flex space-x-2">
                    <button
                      onClick={() => {
                        setEditingAccount(account)
                        setShowForm(true)
                      }}
                      className="text-blue-600 hover:text-blue-800 text-sm px-3 py-1 rounded border border-blue-200 hover:bg-blue-50"
                    >
                      Modifier
                    </button>
                    <button
                      onClick={() => handleDeleteAccount(account.id)}
                      className="text-red-600 hover:text-red-800 text-sm px-3 py-1 rounded border border-red-200 hover:bg-red-50"
                    >
                      Supprimer
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Formulaire modal */}
      {showForm && (
        <BankAccountForm
          onSubmit={handleAccountSubmit}
          onCancel={() => {
            setShowForm(false)
            setEditingAccount(null)
          }}
          initialData={editingAccount}
          isEditing={!!editingAccount}
        />
      )}
    </div>
  )
}
