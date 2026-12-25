import { redirect } from 'next/navigation';

// /hod route is no longer used: HODs use the faculty pages.
// Redirect anyone who lands here to the faculty dashboard.
export default function HodRedirect() {
  redirect('/faculty');
}
