import { redirect } from "next/navigation";

export default async function ShortNdaPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  redirect(`/nda/${token}`);
}
