import { redirect } from 'next/navigation';

/** The tower is part of the career; old links still get there. */
export default function TowerPage() {
  redirect('/career?tab=tower');
}
