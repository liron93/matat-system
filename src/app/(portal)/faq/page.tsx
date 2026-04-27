import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import { FaqAccordion } from './FaqAccordion'
import type { FaqCategory, FaqItem } from '@/types/database'

export default async function FaqPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const admin = createAdminClient()
  const [{ data: catData }, { data: itemData }] = await Promise.all([
    admin.from('faq_categories').select('*').order('sort_order', { ascending: true }),
    admin.from('faq_items').select('*').order('sort_order', { ascending: true }),
  ])

  const categories = (catData ?? []) as FaqCategory[]
  const items = (itemData ?? []) as FaqItem[]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">שאלות נפוצות</h1>
        <p className="text-sm text-gray-500 mt-0.5">תשובות לשאלות הנפוצות ביותר</p>
      </div>
      {items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-gray-400">
          <p>אין שאלות נפוצות עדיין</p>
        </div>
      ) : (
        <FaqAccordion categories={categories} items={items} />
      )}
    </div>
  )
}
