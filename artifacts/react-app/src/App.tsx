import { useState } from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

function Home() {
  const [count, setCount] = useState(0);

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background px-6">
      <Card className="max-w-md w-full">
        <CardHeader>
          <CardTitle className="text-3xl">Hello, React</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-muted-foreground">
            A basic React starter. Edit{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-sm">
              src/App.tsx
            </code>{" "}
            to start building.
          </p>
          <div className="flex items-center gap-4">
            <Button onClick={() => setCount((c) => c + 1)}>
              Count is {count}
            </Button>
            <Button variant="outline" onClick={() => setCount(0)}>
              Reset
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
