import Link from "next/link";
export default function NotFound() {
  return (
    <section className="panel">
      <h1>Order not found</h1>
      <Link href="/">Return to order register</Link>
    </section>
  );
}
