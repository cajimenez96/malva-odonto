"use client";

/*
 * DEV-ONLY PREVIEW (MAL-04). Visual smoke test of the Malva design system
 * (DESIGN.md) and the shadcn/ui components. Not part of the product; remove
 * or guard this route before going to production.
 */

import { useState, type ReactNode } from "react";
import {
  CalendarIcon,
  MoreHorizontalIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h3 className="text-lg">{title}</h3>
      {children}
    </section>
  );
}

const variants = [
  "default",
  "secondary",
  "ghost",
  "destructive",
  "outline",
  "link",
] as const;
const sizes = ["sm", "default", "lg"] as const;

export default function UiPreviewPage() {
  const [date, setDate] = useState<Date | undefined>();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-12 px-4 py-8 sm:px-6 lg:py-12">
      <header className="flex flex-col gap-2">
        <Badge variant="category">Solo desarrollo</Badge>
        <h1>Malva UI preview</h1>
        <p className="text-muted-foreground">
          Vista de prueba del sistema de diseño. Probá Tab, Esc y los foco
          visibles en cada componente.
        </p>
      </header>

      <Section title="Botones">
        <div className="flex flex-col gap-4">
          {variants.map((variant) => (
            <div key={variant} className="flex flex-wrap items-center gap-3">
              <span className="w-24 text-sm text-muted-foreground">
                {variant}
              </span>
              {sizes.map((size) => (
                <Button key={size} variant={variant} size={size}>
                  {size}
                </Button>
              ))}
              <Button variant={variant} disabled>
                disabled
              </Button>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Formularios">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="apellido">Apellido</Label>
            <Input id="apellido" placeholder="Pérez" />
            <p className="text-xs text-muted-foreground">
              Texto de ayuda debajo del campo.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="telefono">Teléfono</Label>
            <Input
              id="telefono"
              aria-invalid
              aria-describedby="telefono-error"
              defaultValue="12"
            />
            <p id="telefono-error" className="text-xs text-error">
              El teléfono es obligatorio.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="dni">DNI (deshabilitado)</Label>
            <Input id="dni" disabled placeholder="Sin dato" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="obra-social">Obra social</Label>
            <Select>
              <SelectTrigger id="obra-social" className="w-full">
                <SelectValue placeholder="Elegí una opción" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="osde">OSDE</SelectItem>
                <SelectItem value="swiss">Swiss Medical</SelectItem>
                <SelectItem value="particular">Particular</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5 md:col-span-2">
            <Label htmlFor="notas">Notas</Label>
            <Textarea id="notas" placeholder="Observaciones del paciente" />
          </div>
          <div className="flex min-h-11 items-center gap-2">
            <Checkbox id="alergia" />
            <Label htmlFor="alergia" className="text-base font-normal">
              Alergia a la penicilina
            </Label>
          </div>
        </div>
      </Section>

      <Section title="Badges y alertas">
        <div className="flex flex-wrap gap-2">
          <Badge>default</Badge>
          <Badge variant="secondary">secondary</Badge>
          <Badge variant="outline">outline</Badge>
          <Badge variant="success">Al día</Badge>
          <Badge variant="neutral">Atendido</Badge>
          <Badge variant="warning">Diabetes</Badge>
          <Badge variant="info">Info</Badge>
          <Badge variant="error">Alergia severa</Badge>
          <Badge variant="category">Ortodoncia</Badge>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <Alert variant="destructive">
            <TriangleAlertIcon />
            <AlertTitle>Alerta médica</AlertTitle>
            <AlertDescription>
              El paciente toma anticoagulantes.
            </AlertDescription>
          </Alert>
          <Alert variant="warning">
            <AlertTitle>Saldo pendiente</AlertTitle>
            <AlertDescription>Debe $ 12.000.</AlertDescription>
          </Alert>
          <Alert variant="success">
            <AlertTitle>Pago registrado</AlertTitle>
            <AlertDescription>El saldo quedó al día.</AlertDescription>
          </Alert>
          <Alert variant="info">
            <AlertTitle>Consejo</AlertTitle>
            <AlertDescription>Podés arrastrar los turnos.</AlertDescription>
          </Alert>
        </div>
      </Section>

      <Section title="Tabs, tabla y card">
        <Tabs defaultValue="historia">
          <TabsList>
            <TabsTrigger value="historia" className="px-4">
              Historia Clínica
            </TabsTrigger>
            <TabsTrigger value="odontograma" className="px-4">
              Odontograma
            </TabsTrigger>
            <TabsTrigger value="cuenta" className="px-4">
              Cuenta Corriente
            </TabsTrigger>
          </TabsList>
          <TabsContent value="historia">
            <Card>
              <CardHeader>
                <CardTitle>María Pérez</CardTitle>
                <CardDescription>34 años · OSDE</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="error">Alergia: penicilina</Badge>
                  <Badge variant="warning">Hipertensión</Badge>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="odontograma">
            <p className="py-4 text-muted-foreground">
              Contenido de odontograma.
            </p>
          </TabsContent>
          <TabsContent value="cuenta">
            <div className="overflow-x-auto rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Concepto</TableHead>
                    <TableHead className="text-right">Monto</TableHead>
                    <TableHead>Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell>02/12</TableCell>
                    <TableCell>Limpieza</TableCell>
                    <TableCell className="text-right">$ 15.000</TableCell>
                    <TableCell>
                      <Badge variant="success">Pagado</Badge>
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>03/12</TableCell>
                    <TableCell>Endodoncia</TableCell>
                    <TableCell className="text-right">$ 45.000</TableCell>
                    <TableCell>
                      <Badge variant="error">Debe</Badge>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        </Tabs>
      </Section>

      <Section title="Skeleton">
        <div className="flex items-center gap-4">
          <Skeleton className="size-12 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-full max-w-sm" />
          </div>
        </div>
      </Section>

      <Section title="Overlays">
        <div className="flex flex-wrap gap-3">
          <Dialog>
            <DialogTrigger asChild>
              <Button size="lg">Abrir Dialog</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Nuevo paciente</DialogTitle>
                <DialogDescription>
                  Solo apellido, nombre y teléfono son obligatorios.
                </DialogDescription>
              </DialogHeader>
              <Input aria-label="Apellido" placeholder="Apellido" />
              <DialogFooter>
                <Button variant="secondary" size="lg">
                  Cancelar
                </Button>
                <Button size="lg">Guardar</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Sheet>
            <SheetTrigger asChild>
              <Button size="lg" variant="outline">
                Abrir Sheet
              </Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Detalle del turno</SheetTitle>
                <SheetDescription>Panel lateral de ejemplo.</SheetDescription>
              </SheetHeader>
            </SheetContent>
          </Sheet>

          <Popover>
            <PopoverTrigger asChild>
              <Button size="lg" variant="outline">
                <CalendarIcon /> Elegir fecha
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-2">
              <Calendar mode="single" selected={date} onSelect={setDate} />
            </PopoverContent>
          </Popover>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon-lg" variant="ghost" aria-label="Más acciones">
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel>Turno</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem>Reprogramar</DropdownMenuItem>
              <DropdownMenuItem variant="destructive">
                Cancelar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            size="lg"
            variant="secondary"
            onClick={() => toast.success("Paciente guardado")}
          >
            Disparar toast
          </Button>
        </div>
      </Section>
    </main>
  );
}
