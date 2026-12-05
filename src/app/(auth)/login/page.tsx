import type { Metadata } from "next";
import Image from "next/image";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import logotipo from "@/assets/logotipo.png";
import { LoginForm } from "@/features/auth/login-form";

export const metadata: Metadata = { title: "Ingresar · Malva Odontología" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-4">
      <Image
        src={logotipo}
        alt="Malva — Salud odontológica integral"
        priority
        sizes="192px"
        className="h-auto w-44 sm:w-48"
      />
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Malva Odontología</CardTitle>
          <CardDescription>
            Ingresá con tu cuenta para continuar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm />
        </CardContent>
      </Card>
    </main>
  );
}
