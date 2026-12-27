import { redirect } from 'next/navigation';

export default function ShopRedirectPage() {
  redirect('/career?tab=market');
}
