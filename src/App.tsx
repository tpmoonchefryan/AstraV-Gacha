import { useEffect, useRef, useState } from "react";
import { InlineAlert, Toast } from "@tcrn/ui-react/approved";
import {
  formatAchievementToast,
  I18nProvider,
  useI18n,
  type AppPageId,
} from "./i18n";
import { CardTalentDetailsProvider } from "./components/CardTalentDetails";
import { AchievementsPage } from "./pages/AchievementsPage";
import { CollectionPage } from "./pages/CollectionPage";
import { DrawPage } from "./pages/DrawPage";
import { ProfilePage } from "./pages/ProfilePage";
import { ShopPage } from "./pages/ShopPage";
import { AppShell } from "./shell/AppShell";
import { GyroProvider } from "./shell/GyroContext";
import { SoundProvider, useSound } from "./shell/SoundContext";
import { ThemeProvider } from "./shell/ThemeContext";
import { GameProvider, useGame } from "./state/GameContext";

function AstraVContent() {
  const [page, setPage] = useState<AppPageId>("draw");
  const [revealing, setRevealing] = useState(false);
  const { locale, dict } = useI18n();
  const { sfx } = useSound();
  const { recentAchievements, dismissAchievements, cardLanguageUnavailable, rolesByNum } = useGame();
  const prevAchLen = useRef(0);

  // Auto-dismiss floating achievement notification after 4.5s (no page reflow)
  useEffect(() => {
    if (recentAchievements.length > prevAchLen.current) {
      sfx.playAchievement();
    }
    prevAchLen.current = recentAchievements.length;
    if (recentAchievements.length === 0) return;
    const timer = window.setTimeout(dismissAchievements, 4500);
    return () => window.clearTimeout(timer);
  }, [dismissAchievements, recentAchievements, sfx]);

  return (
    <AppShell activePage={page} onSelectPage={setPage} revealing={page === "draw" && revealing}>
      {cardLanguageUnavailable && <InlineAlert tone="warning">{dict.offline.cardLanguageUnavailable}</InlineAlert>}
      {page === "draw" && <DrawPage onNavigate={setPage} onRevealChange={setRevealing} />}
      {page === "shop" && <ShopPage onNavigate={setPage} />}
      {page === "collection" && <CollectionPage onNavigate={setPage} />}
      {page === "achievements" && <AchievementsPage />}
      {page === "profile" && <ProfilePage />}

      {recentAchievements.length > 0 && (
        <div className="av-floating-toast" data-testid="achievement-toast">
          <Toast
            tone="positive"
            dismissLabel={dict.drawStudio.closeDialog}
            onDismiss={dismissAchievements}
          >
            {formatAchievementToast(
              recentAchievements,
              locale,
              dict.achievements.autoUnlockedToast,
              rolesByNum.size,
            )}
          </Toast>
        </div>
      )}
    </AppShell>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <SoundProvider>
          <GameProvider>
            <GyroProvider>
              <CardTalentDetailsProvider>
                <AstraVContent />
              </CardTalentDetailsProvider>
            </GyroProvider>
          </GameProvider>
        </SoundProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

export default App;
