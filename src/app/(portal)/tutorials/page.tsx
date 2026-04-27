import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import type { TutorialVideo } from '@/types/database'

function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/)
  return m ? m[1] : null
}

function isStorageUrl(url: string): boolean {
  return url.includes('/storage/v1/object/public/')
}

export default async function TutorialsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const admin = createAdminClient()
  const { data } = await admin
    .from('tutorial_videos')
    .select('*')
    .order('sort_order', { ascending: true })
  const tutorials = (data ?? []) as TutorialVideo[]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">סרטוני הדרכה</h1>
        <p className="text-sm text-gray-500 mt-0.5">סרטונים שיעזרו לכם להפיק את המיטב מהאתר</p>
      </div>

      {tutorials.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-gray-400">
          <p className="text-lg">טרם הועלו סרטוני הדרכה</p>
          <p className="text-sm mt-1">סרטונים יופיעו כאן בקרוב</p>
        </div>
      ) : (
        <div className="space-y-6">
          {tutorials.map((video) => {
            const ytId = youtubeId(video.video_url)
            const isFile = isStorageUrl(video.video_url)
            return (
              <div key={video.id} className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
                {ytId ? (
                  <div className="aspect-video w-full">
                    <iframe
                      src={`https://www.youtube.com/embed/${ytId}`}
                      title={video.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full"
                    />
                  </div>
                ) : isFile ? (
                  <div className="aspect-video w-full bg-black">
                    <video
                      src={video.video_url}
                      controls
                      className="w-full h-full"
                      preload="metadata"
                    />
                  </div>
                ) : (
                  <div className="bg-gray-100 aspect-video flex items-center justify-center">
                    <a href={video.video_url} target="_blank" rel="noopener noreferrer"
                      className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors">
                      פתח סרטון ←
                    </a>
                  </div>
                )}
                <div className="p-5">
                  <h2 className="font-bold text-gray-900 text-base">{video.title}</h2>
                  {video.description && (
                    <p className="text-sm text-gray-500 mt-1 leading-relaxed">{video.description}</p>
                  )}
                  {!ytId && !isFile && (
                    <a href={video.video_url} target="_blank" rel="noopener noreferrer"
                      className="mt-3 inline-block text-sm text-blue-600 hover:underline">
                      {video.video_url}
                    </a>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
