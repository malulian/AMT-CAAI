import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { corsHeaders } from '../_shared/cors.ts'
import { getServiceClient, getUserIdFromRequest } from '../_shared/supabase.ts'

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const userId = await getUserIdFromRequest(req)
    if (!userId) {
      return new Response(JSON.stringify({ error: 'Unauthorized - provide x-api-key header or Bearer token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const supabase = getServiceClient()
    const url = new URL(req.url)

    // GET /api-records — list records
    if (req.method === 'GET') {
      const search = url.searchParams.get('search') || ''
      const workType = url.searchParams.get('work_type') || ''
      const dateFrom = url.searchParams.get('date_from') || ''
      const dateTo = url.searchParams.get('date_to') || ''
      const page = parseInt(url.searchParams.get('page') || '1')
      const limit = parseInt(url.searchParams.get('limit') || '50')
      const offset = (page - 1) * limit

      let query = supabase
        .from('records')
        .select('*', { count: 'exact' })
        .eq('user_id', userId)
        .order('record_date', { ascending: false })
        .range(offset, offset + limit - 1)

      if (workType) query = query.eq('work_type', workType)
      if (dateFrom) query = query.gte('record_date', dateFrom)
      if (dateTo) query = query.lte('record_date', dateTo)
      if (search) {
        query = query.or(
          `client_name.ilike.%${search}%,client_address.ilike.%${search}%,client_city.ilike.%${search}%,equipment_type.ilike.%${search}%,work_description.ilike.%${search}%,site_name.ilike.%${search}%`
        )
      }

      const { data, count, error } = await query

      if (error) throw error

      return new Response(JSON.stringify({
        records: data,
        pagination: { total: count, page, limit, pages: Math.ceil((count || 0) / limit) }
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // POST /api-records — create record
    if (req.method === 'POST') {
      const body = await req.json()
      body.user_id = userId
      if (body.signature_image) body.signed = true

      const { data, error } = await supabase
        .from('records')
        .insert(body)
        .select()
        .single()

      if (error) throw error

      return new Response(JSON.stringify(data), {
        status: 201,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
