import Image from "next/image";

export function Logo({ className = "w-40" }: { className?: string }) {
  return (
    <Image
      src="/logo.png"
      alt="Ticketr: Discover, Book, Enjoy"
      width={900}
      height={252}
      priority
      className={`h-auto ${className}`}
    />
  );
}
