import { redirect } from 'next/navigation';

export default function FreelancersPage() {
  redirect('/tools?group=billing-documents#workflow');
}
