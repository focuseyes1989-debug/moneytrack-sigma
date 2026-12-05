"use client";
import { QueryError } from "@/components/transactions/query-error";
export default function NotFound() {
  return <QueryError code="notFound" />;
}
