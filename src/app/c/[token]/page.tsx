import { redirect } from "next/navigation";

export default async function ShortCallPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  redirect(`/call/${token}`);
}
