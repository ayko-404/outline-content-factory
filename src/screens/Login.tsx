// Login: вход по личной ссылке (решение Никиты 07.12). Паролей нет. Ссылка с токеном — у каждого своя.
import { Send } from 'lucide-react'
import Logo from '../ds/Logo'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default function Login() {
  return (
    <div className="grid min-h-svh place-items-center bg-background p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <Logo className="mb-4 h-6 w-auto self-start text-foreground" />
          <CardTitle className="text-2xl font-semibold tracking-tight">Нужна твоя ссылка</CardTitle>
          <CardDescription>В сервис входят по личной ссылке, её присылает бот. Открой её ещё раз в этом браузере — пароль не нужен.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild size="lg">
            <a href="https://t.me/outline_zavod_bot" target="_blank" rel="noreferrer"><Send />Открыть бота</a>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
