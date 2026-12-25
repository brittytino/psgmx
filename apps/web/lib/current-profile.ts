import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/../../supabase/types/database.types'

export type Profile = Omit<Database['public']['Tables']['users']['Row'], 'roles'> & {
  roles: { isStudent?: boolean; isTeamLeader?: boolean; isCoordinator?: boolean; isPlacementRep?: boolean }
}

/** The signed-in person's own row, whichever of their addresses they signed in with. */
export async function getCurrentProfile(client: SupabaseClient<Database>): Promise<Profile | null> {
  const { data } = await client.rpc('get_my_profile')
  return (data?.[0] as Profile | undefined) ?? null
}
