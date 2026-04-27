import { createAdminClient } from '@/lib/supabase/admin'
import { getAllFigmaDesigns } from '@/app/actions/figma'
import Link from 'next/link'
import type { Project } from '@/types/database'

export default async function AdminFigmaPage() {
  const admin = createAdminClient()
  const { data: projectsRaw } = await admin
    .from('projects')
    .select('id, name, client_name, status')
    .eq('status', 'active')
    .order('created_at', { ascending: false })
  const projects = (projectsRaw ?? []) as Pick<Project, 'id' | 'name' | 'client_name' | 'status'>[]

  const designs = await getAllFigmaDesigns()
  const designMap = new Map(designs.map((d) => [d.project_id, d]))

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">עיצובי Figma</h1>
        <p className="text-sm text-gray-500 mt-0.5">ניהול קישורי Figma ורשימות קומות לכל פרויקט</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {projects.map((project) => {
          const design = designMap.get(project.id)
          return (
            <Link
              key={project.id}
              href={`/admin/figma/${project.id}`}
              className="bg-white rounded-xl border border-gray-200 p-4 hover:border-blue-300 hover:shadow-sm transition-all group"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900 text-sm truncate">{project.name}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{project.client_name}</p>
                </div>
                {design ? (
                  <span className="shrink-0 rounded-full bg-purple-100 px-2 py-0.5 text-xs text-purple-700 font-medium">
                    יש Figma
                  </span>
                ) : (
                  <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-400">
                    ריק
                  </span>
                )}
              </div>
              {design && (
                <p className="text-xs text-gray-500 mt-2">
                  {design.sections.length} קומות · עודכן {new Date(design.updated_at).toLocaleDateString('he-IL')}
                </p>
              )}
              <p className="text-xs text-blue-500 group-hover:text-blue-700 mt-2">פתח ←</p>
            </Link>
          )
        })}
      </div>

      {projects.length === 0 && (
        <div className="text-center py-12 text-gray-400">
          <p>אין פרויקטים פעילים</p>
        </div>
      )}
    </div>
  )
}
