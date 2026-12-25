import { ShieldCheck, AlertTriangle, GraduationCap, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function FacultyGovernancePage() {
  const supabase = await createClient();

  const [
    { count: graduatingStudents },
    { count: pendingArticles },
    { count: totalStudents },
    healthCheck,
  ] = await Promise.all([
    supabase.from('users').select('id, batches!inner(status)', { count: 'exact', head: true })
      .eq('batches.status', 'active_senior')
      .eq('role_label', 'Student'),
    supabase.from('knowledge_brain_articles').select('id', { count: 'exact', head: true })
      .eq('approval_status', 'pending'),
    supabase.from('users').select('id', { count: 'exact', head: true }).eq('role_label', 'Student'),
    supabase.from('app_config').select('rollout_stage').limit(1).maybeSingle(),
  ]);

  const systemHealthy = !healthCheck.error && !!healthCheck.data?.rollout_stage;

  return (
    <div className="max-w-[1400px] mx-auto space-y-8 pb-8">
      <div>
        <h1 className="text-[26px] font-bold text-text-main tracking-tight mb-1">Governance</h1>
        <p className="text-[14px] text-text-muted">Department-wide health and pending reviews.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-[20px] border border-border-light p-6">
          <p className="text-[12px] font-bold text-text-muted uppercase tracking-wider">Total Students</p>
          <div className="flex items-center gap-4 mt-4">
            <p className="text-[32px] font-black text-text-main">{totalStudents ?? 0}</p>
            <Users className="w-7 h-7 text-brand" />
          </div>
        </div>

        <div className="bg-white rounded-[20px] border border-border-light p-6">
          <p className="text-[12px] font-bold text-text-muted uppercase tracking-wider">Pending Articles</p>
          <div className="flex items-center gap-4 mt-4">
            <p className="text-[32px] font-black text-text-main">{pendingArticles ?? 0}</p>
            <AlertTriangle className={`w-7 h-7 ${(pendingArticles ?? 0) > 0 ? 'text-gold' : 'text-sage'}`} />
          </div>
        </div>

        <div className="bg-white rounded-[20px] border border-border-light p-6">
          <p className="text-[12px] font-bold text-text-muted uppercase tracking-wider">System Health</p>
          <div className="flex items-center gap-4 mt-4">
            <p className="text-[32px] font-black text-text-main">{systemHealthy ? 'Good' : 'Degraded'}</p>
            <ShieldCheck className={`w-7 h-7 ${systemHealthy ? 'text-sage' : 'text-red-500'}`} />
          </div>
        </div>

        <div className="bg-white rounded-[20px] border border-border-light p-6">
          <p className="text-[12px] font-bold text-text-muted uppercase tracking-wider">Graduating Cohort</p>
          <div className="flex items-center gap-4 mt-4">
            <p className="text-[32px] font-black text-text-main">{graduatingStudents ?? 0}</p>
            <GraduationCap className="w-7 h-7 text-brand-strong" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-[20px] border border-border-light p-6">
          <h2 className="text-[16px] font-bold text-text-main mb-4">Batch Graduation</h2>
          <p className="text-[13px] text-text-muted leading-relaxed">
            {graduatingStudents ?? 0} students are in their final year. They become alumni automatically at the end of it and keep their accounts.
          </p>
        </div>

        <div className="bg-white rounded-[20px] border border-border-light p-6">
          <h2 className="text-[16px] font-bold text-text-main mb-4">Pending Content Reviews</h2>
          <p className="text-[13px] text-text-muted leading-relaxed">
            {pendingArticles ?? 0} knowledge articles are waiting for approval. Students and AI Senior see them only after approval.
          </p>
        </div>
      </div>
    </div>
  );
}
