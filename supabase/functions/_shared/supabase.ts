import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

export function getServiceClient() {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )
}

export async function getUserIdFromRequest(req: Request): Promise<string | null> {
  // Try API key first
  const apiKey = req.headers.get('x-api-key')
  if (apiKey) {
    const supabase = getServiceClient()
    const { data } = await supabase.rpc('get_user_id_by_api_key', { api_key: apiKey })
    return data || null
  }

  // Try JWT token
  const authHeader = req.headers.get('authorization')
  if (!authHeader) return null

  const token = authHeader.replace('Bearer ', '')
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: `Bearer ${token}` } } }
  )

  const { data: { user } } = await supabase.auth.getUser()
  return user?.id || null
}
