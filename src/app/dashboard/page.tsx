'use client'

import { useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LineChart, Line } from 'recharts'
import TransactionForm from '@/components/forms/TransactionForm'
import BudgetForm from '@/components/forms/BudgetForm'
import ReservationForm from '@/components/forms/ReservationForm'

interface BankAccount {
  id: string
  name: string
  balance: number
  currency: string
  isDefault: boolean
  createdAt: string
  updatedAt: string
}

interface Category {
  id: string
  name: string
  color: string
  icon?: string
}

interface Transaction {
  id: string
  description: string
  amount: number
  type: 'income' | 'expense'
  date: string
  category: Category | null
  bankAccount?: BankAccount
  budget?: Budget
}

interface Budget {
  id: string
  name: string
  amount: number
  spent?: number
  remaining?: number
  percentage?: number
  isOverBudget?: boolean
  period: string
  startDate: string
  endDate?: string
  currency: string
  category: Category | null
  bankAccount?: BankAccount
}

interface Reservation {
  id: string
  name: string
  description?: string
  amount: number
  targetDate?: string
  completed: boolean
  createdAt: string
  updatedAt: string
}

export default function DashboardPage() {
  const { data: session } = useSession()
  const [accounts, setAccounts] = useState<BankAccount[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [hasData, setHasData] = useState(true)

  // États pour les modales
  const [showTransactionForm, setShowTransactionForm] = useState(false)
  const [showBudgetForm, setShowBudgetForm] = useState(false)
  const [showReservationForm, setShowReservationForm] = useState(false)
  const [editingItem, setEditingItem] = useState<any>(null)

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        // Récupérer toutes les données en parallèle
        const [accountsRes, transactionsRes, budgetsRes, reservationsRes] = await Promise.all([
          fetch('/api/bank-accounts'),
          fetch('/api/transactions?limit=10'),
          fetch('/api/budgets'),
          fetch('/api/reservations?completed=false')
        ])

        if (!accountsRes.ok || !transactionsRes.ok || !budgetsRes.ok || !reservationsRes.ok) {
          throw new Error('Erreur lors du chargement des données')
        }

        const accountsData = await accountsRes.json()
        const transactionsData = await transactionsRes.json()
        const budgetsData = await budgetsRes.json()
        const reservationsData = await reservationsRes.json()

        setAccounts(accountsData)
        setTransactions(transactionsData.transactions || transactionsData)
        setBudgets(budgetsData)
        setReservations(reservationsData.reservations || reservationsData)

        // Vérifier s'il y a des données
        const hasAnyData = accountsData.length > 0 || 
                          (transactionsData.transactions || transactionsData).length > 0 ||
                          budgetsData.length > 0 || 
                          (reservationsData.reservations || reservationsData).length > 0
        
        setHasData(hasAnyData)
        setIsLoading(false)
      } catch (error) {
        console.error('Erreur lors du chargement des données:', error)
        setIsLoading(false)
      }
    }

    if (session) {
      fetchDashboardData()
    }
  }, [session])

  const initializeData = async () => {
    try {
      const response = await fetch('/api/init-data', {
        method: 'POST'
      })

      if (response.ok) {
        // Recharger les données après initialisation
        window.location.reload()
      } else {
        console.error('Erreur lors de l\'initialisation des données')
      }
    } catch (error) {
      console.error('Erreur lors de l\'initialisation:', error)
    }
  }

  // Fonctions pour gérer les formulaires
  const handleTransactionSubmit = async (data: any) => {
    try {
      const method = editingItem ? 'PUT' : 'POST'
      const url = editingItem ? `/api/transactions/${editingItem.id}` : '/api/transactions'
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      })

      if (response.ok) {
        setShowTransactionForm(false)
        setEditingItem(null)
        // Recharger les données
        window.location.reload()
      } else {
        console.error('Erreur lors de la sauvegarde de la transaction')
      }
    } catch (error) {
      console.error('Erreur:', error)
    }
  }

  const handleTransactionDelete = async () => {
    if (!editingItem) return
    
    try {
      const response = await fetch(`/api/transactions/${editingItem.id}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        setShowTransactionForm(false)
        setEditingItem(null)
        // Recharger les données
        window.location.reload()
      } else {
        console.error('Erreur lors de la suppression de la transaction')
      }
    } catch (error) {
      console.error('Erreur:', error)
    }
  }

  const handleBudgetSubmit = async (data: any) => {
    try {
      const method = editingItem ? 'PUT' : 'POST'
      const url = editingItem ? `/api/budgets/${editingItem.id}` : '/api/budgets'
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      })

      if (response.ok) {
        setShowBudgetForm(false)
        setEditingItem(null)
        // Recharger les données
        window.location.reload()
      } else {
        console.error('Erreur lors de la sauvegarde du budget')
      }
    } catch (error) {
      console.error('Erreur:', error)
    }
  }

  const handleReservationSubmit = async (data: any) => {
    try {
      const method = editingItem ? 'PUT' : 'POST'
      const url = editingItem ? `/api/reservations/${editingItem.id}` : '/api/reservations'
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      })

      if (response.ok) {
        setShowReservationForm(false)
        setEditingItem(null)
        // Recharger les données
        window.location.reload()
      } else {
        console.error('Erreur lors de la sauvegarde de la réservation')
      }
    } catch (error) {
      console.error('Erreur:', error)
    }
  }

  const closeAllForms = () => {
    setShowTransactionForm(false)
    setShowBudgetForm(false)
    setShowReservationForm(false)
    setEditingItem(null)
  }

  if (isLoading) {
    return (
      <div className="px-4 py-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // Affichage si pas de données
  if (!isLoading && !hasData) {
    return (
      <div className="px-4 py-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">
            Bienvenue, {session?.user?.name}
          </h1>
          <div className="max-w-md mx-auto">
            <div className="card mb-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Commencer avec des données d'exemple
              </h3>
              <p className="text-gray-600 mb-4">
                Voulez-vous initialiser votre compte avec des données d'exemple pour découvrir les fonctionnalités ?
              </p>
              <button 
                onClick={initializeData}
                className="btn-primary w-full"
              >
                Initialiser avec des données d'exemple
              </button>
            </div>
            <p className="text-sm text-gray-500">
              Ou commencez à créer vos propres comptes, budgets et transactions manuellement.
            </p>
          </div>
        </div>
      </div>
    )
  }

  const totalBalance = accounts.reduce((sum, account) => sum + account.balance, 0)
  const totalReserved = reservations.reduce((sum, res) => sum + (res.completed ? 0 : res.amount), 0)
  const totalBudgetAllocated = budgets.reduce((sum, budget) => sum + budget.amount, 0)
  
  // Calculer seulement les dépassements de budget (qui impactent l'argent disponible)
  const totalBudgetOverspent = budgets.reduce((sum, budget) => {
    const spent = budget.spent || 0
    const overspent = Math.max(0, spent - budget.amount) // Seulement le dépassement
    return sum + overspent
  }, 0)
  
  // L'argent disponible = Solde total - Réservations - Budgets alloués - Dépassements de budget
  const availableBalance = totalBalance - totalReserved - totalBudgetAllocated - totalBudgetOverspent

  // Données pour le graphique en secteurs (dépenses par catégorie)
  const expensesByCategory = transactions
    .filter(t => t.type === 'expense') // Les dépenses créées par notre API ont déjà un montant négatif
    .reduce((acc, transaction) => {
      const categoryName = transaction.category?.name || 'Autres'
      const categoryColor = transaction.category?.color || '#6B7280'
      const existingCategory = acc.find(c => c.name === categoryName)
      const value = Math.abs(transaction.amount) // Toujours prendre la valeur absolue pour l'affichage
      
      if (existingCategory) {
        existingCategory.value += value
      } else {
        acc.push({
          name: categoryName,
          value: value,
          color: categoryColor
        })
      }
      return acc
    }, [] as Array<{ name: string; value: number; color: string }>)

  // Données pour l'évolution temporelle (vraies données)
  const monthlyData = (() => {
    const now = new Date()
    const months = []
    
    // Générer les 6 derniers mois
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const monthName = date.toLocaleDateString('fr-FR', { month: 'short' })
      const year = date.getFullYear()
      const month = date.getMonth()
      
      // Filtrer les transactions pour ce mois
      const monthTransactions = transactions.filter(t => {
        const transactionDate = new Date(t.date)
        return transactionDate.getFullYear() === year && transactionDate.getMonth() === month
      })
      
      // Calculer revenus et dépenses
      const income = monthTransactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + Math.abs(t.amount), 0)
      
      const expenses = monthTransactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + Math.abs(t.amount), 0)
      
      const savings = income - expenses
      
      months.push({
        month: monthName,
        income: Number(income.toFixed(2)),
        expenses: Number(expenses.toFixed(2)),
        savings: Number(savings.toFixed(2))
      })
    }
    
    return months
  })()

  return (
    <div className="px-4 py-6">
      <div className="mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Bienvenue, {session?.user?.name}
            </h1>
            <p className="text-gray-600 mt-2">
              Voici un aperçu de vos finances personnelles
            </p>
          </div>
          <div className="flex gap-2 mt-4 sm:mt-0">
            <button
              onClick={() => setShowTransactionForm(true)}
              className="btn-primary text-sm px-4 py-2"
            >
              + Transaction
            </button>
            <button
              onClick={() => setShowBudgetForm(true)}
              className="btn-secondary text-sm px-4 py-2"
            >
              + Budget
            </button>
            <button
              onClick={() => setShowReservationForm(true)}
              className="btn-secondary text-sm px-4 py-2"
            >
              + Réservation
            </button>
          </div>
        </div>
      </div>

      {/* Cartes de résumé */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
        <div className="card">
          <h3 className="text-sm font-medium text-gray-500">Solde total</h3>
          <p className="text-2xl font-semibold text-gray-900">
            {totalBalance.toFixed(2)} €
          </p>
          <p className="text-sm text-gray-600 mt-1">
            {accounts.length} compte{accounts.length > 1 ? 's' : ''}
          </p>
        </div>

        <div className="card">
          <h3 className="text-sm font-medium text-gray-500">Argent réservé</h3>
          <p className="text-2xl font-semibold text-orange-600">
            {totalReserved.toFixed(2)} €
          </p>
          <p className="text-sm text-gray-600 mt-1">
            {reservations.filter(r => !r.completed).length} réservation{reservations.filter(r => !r.completed).length > 1 ? 's' : ''}
          </p>
        </div>

        <div className="card">
          <h3 className="text-sm font-medium text-gray-500">Budget alloué</h3>
          <p className="text-2xl font-semibold text-blue-600">
            {totalBudgetAllocated.toFixed(2)} €
          </p>
          <p className="text-sm text-gray-600 mt-1">
            Budgets configurés
          </p>
        </div>

        <div className="card">
          <h3 className="text-sm font-medium text-gray-500">Dépassements</h3>
          <p className={`text-2xl font-semibold ${totalBudgetOverspent > 0 ? 'text-red-600' : 'text-gray-400'}`}>
            {totalBudgetOverspent.toFixed(2)} €
          </p>
          <p className="text-sm text-gray-600 mt-1">
            Budgets dépassés
          </p>
        </div>

        <div className="card">
          <h3 className="text-sm font-medium text-gray-500">Disponible</h3>
          <p className={`text-2xl font-semibold ${availableBalance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {availableBalance.toFixed(2)} €
          </p>
          <p className="text-sm text-gray-600 mt-1">
            Argent libre
          </p>
        </div>
      </div>

      {/* Graphique */}
      <div className="mb-8">
        {/* Graphique en secteurs - Dépenses par catégorie */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Dépenses par catégorie
          </h3>
          {expensesByCategory.length > 0 ? (
            <>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expensesByCategory}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => {
                        const percentValue = Number(percent) || 0
                        return `${name} ${(percentValue * 100).toFixed(0)}%`
                      }}
                      outerRadius={100}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {expensesByCategory.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => `${Number(value).toFixed(2)} €`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              
              {/* Légende détaillée */}
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                {expensesByCategory.map((category, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center space-x-3">
                      <div
                        className="w-4 h-4 rounded-full"
                        style={{ backgroundColor: category.color }}
                      ></div>
                      <span className="font-medium text-gray-900">{category.name}</span>
                    </div>
                    <div className="text-right">
                      <span className="font-semibold text-gray-900">{category.value.toFixed(2)} €</span>
                      <div className="text-xs text-gray-500">
                        {((category.value / expensesByCategory.reduce((sum, cat) => sum + cat.value, 0)) * 100).toFixed(1)}%
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="h-80 flex items-center justify-center text-gray-500">
              <div className="text-center">
                <p className="mb-2">Aucune dépense à afficher</p>
                <button
                  onClick={() => setShowTransactionForm(true)}
                  className="btn-primary text-sm"
                >
                  Ajouter une transaction
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Graphique d'évolution temporelle */}
      <div className="card mb-8">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          Évolution mensuelle (6 derniers mois)
        </h3>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip formatter={(value) => `${Number(value).toFixed(2)} €`} />
              <Legend />
              <Line type="monotone" dataKey="income" stroke="#059669" name="Revenus" strokeWidth={2} />
              <Line type="monotone" dataKey="expenses" stroke="#EF4444" name="Dépenses" strokeWidth={2} />
              <Line type="monotone" dataKey="savings" stroke="#3B82F6" name="Économies" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Transactions récentes, budgets et réservations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Transactions récentes */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              Transactions récentes
            </h3>
            <button
              onClick={() => setShowTransactionForm(true)}
              className="btn-primary text-sm px-3 py-1"
            >
              + Ajouter
            </button>
          </div>
          <div className="space-y-3">
            {transactions.slice(0, 5).map((transaction) => (
              <div key={transaction.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 group">
                <div className="flex items-center space-x-3">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: transaction.category?.color || '#6B7280' }}
                  ></div>
                  <div>
                    <p className="font-medium text-gray-900">{transaction.description}</p>
                    <p className="text-sm text-gray-500">{transaction.category?.name || 'Autres'}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="text-right">
                    <p className={`font-semibold ${transaction.amount > 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {transaction.amount > 0 ? '+' : ''}{transaction.amount.toFixed(2)} €
                    </p>
                    <p className="text-sm text-gray-500">{new Date(transaction.date).toLocaleDateString('fr-FR')}</p>
                  </div>
                  <button
                    onClick={() => {
                      setEditingItem(transaction)
                      setShowTransactionForm(true)
                    }}
                    className="opacity-0 group-hover:opacity-100 text-blue-600 hover:text-blue-800 text-sm px-2 py-1 rounded transition-opacity"
                  >
                    ✏️
                  </button>
                </div>
              </div>
            ))}
            {transactions.length === 0 && (
              <div className="text-center py-8 text-gray-500">
                <p className="mb-2">Aucune transaction</p>
                <button
                  onClick={() => setShowTransactionForm(true)}
                  className="btn-primary text-sm"
                >
                  Créer votre première transaction
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Budgets */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              Budgets actuels
            </h3>
            <button
              onClick={() => setShowBudgetForm(true)}
              className="btn-primary text-sm px-3 py-1"
            >
              + Ajouter
            </button>
          </div>
          <div className="space-y-3">
            {budgets.map((budget) => {
              const spent = budget.spent || 0
              const remaining = budget.amount - spent
              const percentage = budget.amount > 0 ? (spent / budget.amount) * 100 : 0
              const isOverBudget = spent > budget.amount

              return (
                <div key={budget.id} className="p-3 border rounded-lg hover:bg-gray-50 group">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <p className="font-medium text-gray-900">{budget.name}</p>
                      <p className="text-sm text-gray-500">{budget.category?.name || 'Aucune catégorie'}</p>
                    </div>
                    <div className="flex items-center space-x-3">
                      <div className="text-right">
                        <p className={`font-semibold ${isOverBudget ? 'text-red-600' : 'text-blue-600'}`}>
                          {spent.toFixed(2)} € / {budget.amount.toFixed(2)} €
                        </p>
                        <p className={`text-sm ${remaining >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {remaining >= 0 ? 'Reste' : 'Dépassé de'} {Math.abs(remaining).toFixed(2)} €
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          setEditingItem(budget)
                          setShowBudgetForm(true)
                        }}
                        className="opacity-0 group-hover:opacity-100 text-blue-600 hover:text-blue-800 text-sm px-2 py-1 rounded transition-opacity"
                      >
                        ✏️
                      </button>
                    </div>
                  </div>
                  {/* Barre de progression */}
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full transition-all duration-300 ${
                        isOverBudget ? 'bg-red-500' : percentage > 80 ? 'bg-yellow-500' : 'bg-blue-500'
                      }`}
                      style={{ width: `${Math.min(percentage, 100)}%` }}
                    ></div>
                  </div>
                  <div className="flex justify-between items-center mt-1">
                    <span className="text-xs text-gray-500">
                      {percentage.toFixed(0)}% utilisé
                    </span>
                    {isOverBudget && (
                      <span className="text-xs text-red-600 font-medium">
                        Dépassement !
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
            {budgets.length === 0 && (
              <div className="text-center py-8 text-gray-500">
                <p className="mb-2">Aucun budget</p>
                <button
                  onClick={() => setShowBudgetForm(true)}
                  className="btn-primary text-sm"
                >
                  Créer votre premier budget
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Réservations */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              Réservations d'argent
            </h3>
            <button
              onClick={() => setShowReservationForm(true)}
              className="btn-primary text-sm px-3 py-1"
            >
              + Ajouter
            </button>
          </div>
          <div className="space-y-3">
            {reservations.map((reservation) => (
              <div key={reservation.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 cursor-pointer">
                <div>
                  <p className="font-medium text-gray-900">{reservation.name}</p>
                  <p className="text-sm text-gray-500">
                    {reservation.completed ? 'Terminée' : 'En cours'}
                  </p>
                  {reservation.targetDate && (
                    <p className="text-xs text-gray-400">
                      Cible: {new Date(reservation.targetDate).toLocaleDateString('fr-FR')}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="font-semibold text-orange-600">
                    {reservation.amount.toFixed(2)} €
                  </p>
                  {reservation.completed && (
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                      ✓ Complétée
                    </span>
                  )}
                </div>
              </div>
            ))}
            {reservations.length === 0 && (
              <div className="text-center py-8 text-gray-500">
                <p className="mb-2">Aucune réservation</p>
                <button
                  onClick={() => setShowReservationForm(true)}
                  className="btn-primary text-sm"
                >
                  Créer votre première réservation
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modales des formulaires */}
      {showTransactionForm && (
        <TransactionForm
          onSubmit={handleTransactionSubmit}
          onCancel={closeAllForms}
          onDelete={editingItem ? handleTransactionDelete : undefined}
          initialData={editingItem}
          isEditing={!!editingItem}
        />
      )}

      {showBudgetForm && (
        <BudgetForm
          onSubmit={handleBudgetSubmit}
          onCancel={closeAllForms}
          initialData={editingItem}
          isEditing={!!editingItem}
        />
      )}

      {showReservationForm && (
        <ReservationForm
          onSubmit={handleReservationSubmit}
          onCancel={closeAllForms}
          initialData={editingItem}
          isEditing={!!editingItem}
        />
      )}
    </div>
  )
}
