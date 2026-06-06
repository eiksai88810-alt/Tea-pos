import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LayoutGrid } from "lucide-react";

export function PlaceholderPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-1.5 text-[15px] text-slate-500 font-medium">{description}</p>
      </div>
      <Card className="border-none shadow-[0_4px_24px_rgba(0,0,0,0.04)] bg-white/60 backdrop-blur-xl">
        <CardHeader className="flex-row items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shadow-sm">
             <LayoutGrid className="h-6 w-6" />
          </div>
          <CardTitle className="text-xl font-bold tracking-tight text-slate-800">{title}</CardTitle>
        </CardHeader>
        <CardContent className="text-[15px] text-slate-500 font-medium pb-8">
          This route is ready for the next workflow surface.
        </CardContent>
      </Card>
    </div>
  );
}
