import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { AuthShell } from "@/components/auth/AuthShell";
import { AppLayout } from "@/components/layout/AppLayout";
import { AppShell, OnboardShell } from "@/components/layout/Shell";
import { SoftGate } from "@/routes/SoftGate";
import { Paths } from "@/routes/Paths";
import { RouteChunkFallback } from "@/routes/RouteChunkFallback";
import { BrowsePage } from "@/pages/BrowsePage";
import { loadHomeFeedPage, loadRankPage } from "@/routes/lazyPages";
import { CatalogProvider } from "@/shared/catalog/CatalogContext";

const HomeFeedPage = lazy(() =>
  loadHomeFeedPage().then((m) => ({ default: m.HomeFeedPage })),
);
const RankPage = lazy(() =>
  loadRankPage().then((m) => ({ default: m.RankPage })),
);

const CreatorPage = lazy(() =>
  import("@/pages/CreatorPage").then((m) => ({ default: m.CreatorPage })),
);
const CreatorPacksPage = lazy(() =>
  import("@/pages/CreatorPacksPage").then((m) => ({
    default: m.CreatorPacksPage,
  })),
);
const CreatorThemePage = lazy(() =>
  import("@/pages/CreatorThemePage").then((m) => ({
    default: m.CreatorThemePage,
  })),
);
const MotionCardPage = lazy(() =>
  import("@/pages/MotionCardPage").then((m) => ({ default: m.MotionCardPage })),
);
const GamePage = lazy(() =>
  import("@/pages/GamePage").then((m) => ({ default: m.GamePage })),
);
const GameWinPage = lazy(() =>
  import("@/pages/GameWinPage").then((m) => ({ default: m.GameWinPage })),
);
const GameNowinPage = lazy(() =>
  import("@/pages/GameNowinPage").then((m) => ({ default: m.GameNowinPage })),
);
const PhotoScratchPage = lazy(() =>
  import("@/pages/PhotoScratchPage").then((m) => ({
    default: m.PhotoScratchPage,
  })),
);

const CollectionPage = lazy(() =>
  import("@/pages/CollectionPage").then((m) => ({ default: m.CollectionPage })),
);
const LABS_ENABLED =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_LABS === "1";

// Each import() must sit behind LABS_ENABLED so Rollup drops the lab chunks.
const NoLabPage = () => null;
const GameUiPage = LABS_ENABLED
  ? lazy(() =>
      import("@/pages/GameUiPage").then((m) => ({ default: m.GameUiPage })),
    )
  : NoLabPage;
const NowinPage = LABS_ENABLED
  ? lazy(() =>
      import("@/pages/NowinPage").then((m) => ({ default: m.NowinPage })),
    )
  : NoLabPage;
const AudioTestPage = LABS_ENABLED
  ? lazy(() =>
      import("@/pages/AudioTestPage").then((m) => ({
        default: m.AudioTestPage,
      })),
    )
  : NoLabPage;
const PhotoCardLabPage = LABS_ENABLED
  ? lazy(() =>
      import("@/pages/PhotoCardLabPage").then((m) => ({
        default: m.PhotoCardLabPage,
      })),
    )
  : NoLabPage;
const VideoCardLabPage = LABS_ENABLED
  ? lazy(() =>
      import("@/pages/VideoCardLabPage").then((m) => ({
        default: m.VideoCardLabPage,
      })),
    )
  : NoLabPage;
const CardOpenTestPage = LABS_ENABLED
  ? lazy(() =>
      import("@/pages/CardOpenTestPage").then((m) => ({
        default: m.CardOpenTestPage,
      })),
    )
  : NoLabPage;
const CoverFlowV2Page = LABS_ENABLED
  ? lazy(() =>
      import("@/pages/CoverFlowV2Page").then((m) => ({
        default: m.CoverFlowV2Page,
      })),
    )
  : NoLabPage;
const MobileCarouselPage = LABS_ENABLED
  ? lazy(() =>
      import("@/pages/MobileCarouselPage").then((m) => ({
        default: m.MobileCarouselPage,
      })),
    )
  : NoLabPage;
const PreLoaderPage = LABS_ENABLED
  ? lazy(() =>
      import("@/pages/PreLoaderPage").then((m) => ({
        default: m.PreLoaderPage,
      })),
    )
  : NoLabPage;
const ComponentLabPage = LABS_ENABLED
  ? lazy(() =>
      import("@/pages/ComponentLabPage").then((m) => ({
        default: m.ComponentLabPage,
      })),
    )
  : NoLabPage;
const ProfilePage = lazy(() =>
  import("@/pages/ProfilePage").then((m) => ({ default: m.ProfilePage })),
);
const FollowingPage = lazy(() =>
  import("@/pages/FollowingPage").then((m) => ({ default: m.FollowingPage })),
);
const GameSettingsPage = lazy(() =>
  import("@/pages/GameSettingsPage").then((m) => ({
    default: m.GameSettingsPage,
  })),
);
const ContentPreferencesPage = lazy(() =>
  import("@/pages/ContentPreferencesPage").then((m) => ({
    default: m.ContentPreferencesPage,
  })),
);
const PurchaseFlowPage = lazy(() =>
  import("@/pages/PurchaseFlowPage").then((m) => ({
    default: m.PurchaseFlowPage,
  })),
);
const WelcomePage = lazy(() =>
  import("@/pages/WelcomePage").then((m) => ({ default: m.WelcomePage })),
);
const RecIntroPage = lazy(() =>
  import("@/pages/RecIntroPage").then((m) => ({ default: m.RecIntroPage })),
);
const RecSwipePage = lazy(() =>
  import("@/pages/RecSwipePage").then((m) => ({ default: m.RecSwipePage })),
);
const ResetPasswordPage = lazy(() =>
  import("@/pages/ResetPasswordPage").then((m) => ({
    default: m.ResetPasswordPage,
  })),
);
const RewardsPage = lazy(() =>
  import("@/pages/RewardsPage").then((m) => ({ default: m.RewardsPage })),
);
const ChangePasswordPage = lazy(() =>
  import("@/pages/ChangePasswordPage").then((m) => ({
    default: m.ChangePasswordPage,
  })),
);
const EditProfilePage = lazy(() =>
  import("@/pages/EditProfilePage").then((m) => ({
    default: m.EditProfilePage,
  })),
);
const StorePage = lazy(() =>
  import("@/pages/StorePage").then((m) => ({ default: m.StorePage })),
);
const InboxPage = lazy(() =>
  import("@/pages/InboxPage").then((m) => ({ default: m.InboxPage })),
);
const CartPage = lazy(() =>
  import("@/pages/CartPage").then((m) => ({ default: m.CartPage })),
);
const TransactionHistoryPage = lazy(() =>
  import("@/pages/TransactionHistoryPage").then((m) => ({
    default: m.TransactionHistoryPage,
  })),
);
const GameHistoryPage = lazy(() =>
  import("@/pages/GameHistoryPage").then((m) => ({
    default: m.GameHistoryPage,
  })),
);
const HelpCentrePage = lazy(() =>
  import("@/pages/HelpCentrePage").then((m) => ({
    default: m.HelpCentrePage,
  })),
);
const PackOddsPage = lazy(() =>
  import("@/pages/PackOddsPage").then((m) => ({
    default: m.PackOddsPage,
  })),
);
const DeleteAccountPage = lazy(() =>
  import("@/pages/DeleteAccountPage").then((m) => ({
    default: m.DeleteAccountPage,
  })),
);
const LpBuildExperience = lazy(() =>
  import("@/pages/lp-build/LpBuildExperience").then((m) => ({
    default: m.LpBuildExperience,
  })),
);


function GameCatalogRoute({ children }: { children: ReactNode }) {
  return <CatalogProvider>{children}</CatalogProvider>;
}

function ResetQueryRedirect() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const needsReset = params.has("reset") || params.has("token");
    if (needsReset && location.pathname !== Paths.resetPassword) {
      navigate(
        { pathname: Paths.resetPassword, search: location.search },
        { replace: true },
      );
    }
  }, [location.pathname, location.search, navigate]);

  return null;
}

export function AppRoutes() {
  return (
    <>
      <ResetQueryRedirect />
      <Suspense fallback={<RouteChunkFallback />}>
        <Routes>
          <Route
            path={Paths.loading}
            element={<Navigate to={Paths.home} replace />}
          />
          {LABS_ENABLED && (
            <>
              <Route
                path={Paths.preLoader}
                element={
                  <AppShell label="Pre-loader">
                    <PreLoaderPage />
                  </AppShell>
                }
              />
              <Route
                path={Paths.componentLab}
                element={
                  <AppShell>
                    <ComponentLabPage />
                  </AppShell>
                }
              />
            </>
          )}
          <Route
            path={Paths.resetPassword}
            element={
              <AuthShell mode="recover">
                <ResetPasswordPage />
              </AuthShell>
            }
          />
          <Route
            path={Paths.recommend}
            element={
              <OnboardShell intro>
                <RecIntroPage />
              </OnboardShell>
            }
          />
          <Route
            path={Paths.recommendSwipe}
            element={
              <OnboardShell swipe>
                <RecSwipePage />
              </OnboardShell>
            }
          />
          <Route
            path={Paths.welcome}
            element={
              <OnboardShell>
                <WelcomePage />
              </OnboardShell>
            }
          />
          <Route path={Paths.lpBuild} element={<LpBuildExperience />} />

          <Route
            element={
              <AppShell>
                <AppLayout />
              </AppShell>
            }
          >
            {/* Store → pack browse at root; Home → reel; Rank → leaderboard */}
            <Route index element={<BrowsePage />} />
            <Route path="discover" element={<HomeFeedPage />} />
            <Route
              path="rank"
              element={
                <SoftGate tab="home">
                  <RankPage />
                </SoftGate>
              }
            />
            {/* Legacy sandbox URL — design is now the logged-in home. */}
            <Route
              path="home-version2"
              element={<Navigate to={Paths.home} replace />}
            />
            {/* Legacy paths → root Home */}
            <Route path="browse" element={<Navigate to={Paths.home} replace />} />
            <Route
              path="loggedInHome"
              element={<Navigate to={Paths.home} replace />}
            />
            {/* Deep-link: land on Home and open the global search overlay. */}
            <Route
              path="search"
              element={
                <Navigate
                  to={Paths.homeSearch}
                  replace
                  state={{ openPackLibrary: true }}
                />
              }
            />
            <Route path="creator/:id" element={<CreatorPage />} />
            <Route path="creator/:id/packs" element={<CreatorPacksPage />} />
            <Route
              path="creator/:id/theme/:themeId"
              element={<CreatorThemePage />}
            />
            <Route
              path="creator/:id/motion/:cardId"
              element={<MotionCardPage />}
            />
            <Route
              path="collection"
              element={
                <SoftGate tab="hub">
                  <CollectionPage />
                </SoftGate>
              }
            />
            <Route
              path="rewards"
              element={
                <SoftGate tab="hub">
                  <RewardsPage />
                </SoftGate>
              }
            />
            <Route
              path="profile"
              element={<Navigate to={Paths.settings} replace />}
            />
            <Route
              path="profile/edit"
              element={
                <SoftGate tab="profile">
                  <EditProfilePage />
                </SoftGate>
              }
            />
            <Route
              path="profile/following"
              element={
                <SoftGate tab="profile">
                  <FollowingPage />
                </SoftGate>
              }
            />
            <Route
              path="profile/game-settings"
              element={
                <SoftGate tab="profile">
                  <GameSettingsPage />
                </SoftGate>
              }
            />
            <Route
              path="profile/content-preferences"
              element={
                <SoftGate tab="profile">
                  <ContentPreferencesPage />
                </SoftGate>
              }
            />
            <Route
              path="profile/transactions"
              element={
                <SoftGate tab="profile">
                  <TransactionHistoryPage />
                </SoftGate>
              }
            />
            <Route
              path="profile/game-history"
              element={
                <SoftGate tab="profile">
                  <GameHistoryPage />
                </SoftGate>
              }
            />
            <Route path="get-diamonds" element={<StorePage />} />
            <Route path="store" element={<Navigate to={Paths.store} replace />} />
            <Route path="help" element={<HelpCentrePage />} />
            <Route path="legal/odds" element={<PackOddsPage />} />
            <Route
              path="profile/delete-account"
              element={
                <SoftGate tab="profile">
                  <DeleteAccountPage />
                </SoftGate>
              }
            />
            <Route
              path="profile/change-password"
              element={
                <SoftGate tab="profile">
                  <ChangePasswordPage />
                </SoftGate>
              }
            />
            <Route
              path="settings/change-password"
              element={<Navigate to={Paths.changePassword} replace />}
            />
            <Route
              path="settings"
              element={
                <SoftGate tab="profile">
                  <ProfilePage />
                </SoftGate>
              }
            />
            <Route
              path="inbox"
              element={
                <SoftGate tab="profile" action={{ type: "inbox" }}>
                  <InboxPage />
                </SoftGate>
              }
            />
            <Route
              path="pack-pocket"
              element={
                <SoftGate tab="feed" action={{ type: "cart" }}>
                  <CatalogProvider>
                    <CartPage />
                  </CatalogProvider>
                </SoftGate>
              }
            />
            <Route
              path="cart"
              element={<Navigate to={Paths.packPocket} replace />}
            />
            <Route
              path="purchase/tear-open"
              element={
                <CatalogProvider>
                  <PurchaseFlowPage />
                </CatalogProvider>
              }
            />
            <Route
              path="purchase/:packId"
              element={
                <CatalogProvider>
                  <PurchaseFlowPage />
                </CatalogProvider>
              }
            />
            <Route path="game/win" element={<GameWinPage />} />
            <Route path="game/nowin" element={<GameNowinPage />} />
            <Route
              path="game"
              element={
                <GameCatalogRoute>
                  <GamePage />
                </GameCatalogRoute>
              }
            />
            {LABS_ENABLED && (
              <>
                <Route path="nowin" element={<NowinPage />} />
                <Route
                  path="coverflow-v2"
                  element={
                    <CatalogProvider>
                      <CoverFlowV2Page />
                    </CatalogProvider>
                  }
                />
                <Route
                  path="mobile-carousel"
                  element={
                    <CatalogProvider>
                      <MobileCarouselPage />
                    </CatalogProvider>
                  }
                />
                <Route
                  path="game-ui"
                  element={
                    <GameCatalogRoute>
                      <GameUiPage />
                    </GameCatalogRoute>
                  }
                />
                <Route
                  path="audio-test"
                  element={
                    <GameCatalogRoute>
                      <AudioTestPage />
                    </GameCatalogRoute>
                  }
                />
                <Route
                  path="photo-card-lab"
                  element={
                    <GameCatalogRoute>
                      <PhotoCardLabPage />
                    </GameCatalogRoute>
                  }
                />
                <Route
                  path="video-card-lab"
                  element={
                    <GameCatalogRoute>
                      <VideoCardLabPage />
                    </GameCatalogRoute>
                  }
                />
                <Route
                  path="card-open-test"
                  element={
                    <CatalogProvider>
                      <CardOpenTestPage />
                    </CatalogProvider>
                  }
                />
              </>
            )}
            <Route
              path="photo-scratch"
              element={
                <GameCatalogRoute>
                  <PhotoScratchPage />
                </GameCatalogRoute>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to={Paths.home} replace />} />
        </Routes>
      </Suspense>
    </>
  );
}
