import type { Metadata } from "next";
import NotFound404 from "@/components/NotFound404";

export const metadata: Metadata = {
  title: "404 - Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return <NotFound404 />;
}
