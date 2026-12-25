import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://xtofxvxpweoqzcucyzzo.supabase.co'
const supabasePublishableKey = 'sb_publishable_H5Q8mnVQhFEByWNT43O1fA_hEJbwwsB'

export const supabase = createClient(supabaseUrl, supabasePublishableKey)
