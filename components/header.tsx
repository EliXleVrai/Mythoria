import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
export default async function Header() {
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = user ? await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle() : { data: null };
  return <header className="nav"><Link className="brand" href="/dashboard">CHRONIQUES</Link><nav className="row"><Link href="/dashboard">Campagnes</Link>{profile?.role === 'admin' && <Link href="/admin/campaigns">Administration</Link>}{user && <form action="/auth/signout" method="post"><button className="button">Déconnexion</button></form>}</nav></header>;
}
