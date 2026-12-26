import { useTheme } from "@/hooks/use-app-theme";
import { View, ViewStyle, useWindowDimensions } from "react-native";
import { Skeleton, SkeletonGroup } from "../ui/skeleton";

const SIDE = 20;
const GAP = 12;

/** The same card surface the real screens use */
const useCardStyle = (): ViewStyle => {
  const { theme: t } = useTheme();
  return {
    borderRadius: 22,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
    overflow: "hidden",
  };
};

/* ------------------------------------------------------------------ */
/* Rental card (home grid)                                             */
/* ------------------------------------------------------------------ */

export const RentalCardSkeleton = ({ width }: { width: number }) => {
  const card = useCardStyle();
  return (
    <View style={[card, { width }]}>
      <Skeleton height={128} radius={0} />
      <View style={{ padding: 12, gap: 4 }}>
        <Skeleton width="38%" height={10} />
        <View style={{ minHeight: 38, justifyContent: "center", gap: 6 }}>
          <Skeleton width="92%" height={12} />
          <Skeleton width="64%" height={12} />
        </View>
        <Skeleton width="55%" height={11} style={{ marginTop: 2 }} />
        <Skeleton width="45%" height={16} style={{ marginTop: 4 }} />
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            marginTop: 4,
          }}
        >
          <Skeleton width={72} height={22} radius={10} />
          <Skeleton width="38%" height={10} />
        </View>
        <Skeleton width={26} height={18} radius={9} style={{ marginTop: 6 }} />
      </View>
    </View>
  );
};

/** A grid of card skeletons, optionally with a section title above it */
export const RentalGridSkeleton = ({
  count = 4,
  withHeader = true,
}: {
  count?: number;
  withHeader?: boolean;
}) => {
  const { width } = useWindowDimensions();
  const cardWidth = (width - SIDE * 2 - GAP) / 2;
  return (
    <SkeletonGroup label="Loading rentals">
      {withHeader && (
        <View style={{ marginTop: 26, marginBottom: 14 }}>
          <Skeleton width={150} height={19} radius={8} />
        </View>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
        {Array.from({ length: count }).map((_, i) => (
          <RentalCardSkeleton key={i} width={cardWidth} />
        ))}
      </View>
    </SkeletonGroup>
  );
};

/* ------------------------------------------------------------------ */
/* My Rentals (owner listings)                                         */
/* ------------------------------------------------------------------ */

/** Roughly how tall one card is (92 photo + padding + the action row) plus the gap */
const MY_RENTAL_ROW = 172;
/** Space the top bar and the Active / Archived tabs take above the list */
const MY_RENTALS_HEADER = 130;

/**
 * `fill` makes the skeleton cover the whole screen: it uses the full width and
 * shows as many cards as it takes to reach the bottom of the phone.
 */
export const MyRentalsSkeleton = ({
  count,
  fill = false,
}: {
  count?: number;
  fill?: boolean;
}) => {
  const card = useCardStyle();
  const { theme: t } = useTheme();
  const { height } = useWindowDimensions();
  const rows = fill
    ? Math.max(3, Math.ceil((height - MY_RENTALS_HEADER) / MY_RENTAL_ROW))
    : (count ?? 3);
  return (
    <SkeletonGroup
      label="Loading your rentals"
      style={{ gap: 12, alignSelf: "stretch", width: "100%" }}
    >
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={card}>
          <View style={{ flexDirection: "row", gap: 14, padding: 12 }}>
            <Skeleton width={92} height={92} radius={16} />
            <View style={{ flex: 1, gap: 7 }}>
              <Skeleton width="30%" height={10} />
              <Skeleton width="85%" height={14} />
              <Skeleton width="50%" height={11} />
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginTop: 6,
                }}
              >
                <Skeleton width="36%" height={14} />
                <Skeleton width={64} height={20} radius={10} />
              </View>
            </View>
          </View>
          <View
            style={{
              flexDirection: "row",
              borderTopWidth: 1,
              borderTopColor: t.w(0.08),
            }}
          >
            {[0, 1, 2].map((k) => (
              <View
                key={k}
                style={{ flex: 1, alignItems: "center", paddingVertical: 14 }}
              >
                <Skeleton width={46} height={12} />
              </View>
            ))}
          </View>
        </View>
      ))}
    </SkeletonGroup>
  );
};

/* ------------------------------------------------------------------ */
/* Rental requests list                                                */
/* ------------------------------------------------------------------ */

export const RequestListSkeleton = ({ count = 4 }: { count?: number }) => {
  const card = useCardStyle();
  return (
    <SkeletonGroup label="Loading requests" style={{ gap: 12 }}>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={[card, { padding: 16, gap: 10 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Skeleton width={44} height={44} radius={14} />
            <View style={{ flex: 1, gap: 7 }}>
              <Skeleton width="65%" height={14} />
              <Skeleton width="40%" height={11} />
            </View>
            <Skeleton width={72} height={24} radius={12} />
          </View>
          <Skeleton width="55%" height={12} />
          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            <Skeleton width="30%" height={12} />
            <Skeleton width="26%" height={11} />
          </View>
        </View>
      ))}
    </SkeletonGroup>
  );
};

/* ------------------------------------------------------------------ */
/* Rental details page                                                 */
/* ------------------------------------------------------------------ */

export const RentalDetailsSkeleton = () => {
  const card = useCardStyle();
  return (
    <SkeletonGroup
      label="Loading rental details"
      style={{ flex: 1, paddingHorizontal: SIDE, paddingTop: 6, gap: 14 }}
    >
      <Skeleton height={230} radius={22} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Skeleton width={84} height={26} radius={13} />
        <Skeleton width={96} height={26} radius={13} />
      </View>
      <Skeleton width="75%" height={24} />
      <Skeleton width="40%" height={13} />
      <View
        style={[
          card,
          {
            padding: 16,
            flexDirection: "row",
            justifyContent: "space-between",
          },
        ]}
      >
        <View style={{ gap: 8 }}>
          <Skeleton width={80} height={11} />
          <Skeleton width={120} height={22} />
        </View>
        <View style={{ gap: 8, alignItems: "flex-end" }}>
          <Skeleton width={110} height={11} />
          <Skeleton width={90} height={18} />
        </View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
        {[0, 1].map((i) => (
          <View key={i} style={[card, { flex: 1, padding: 14, gap: 8 }]}>
            <Skeleton width="50%" height={11} />
            <Skeleton width="75%" height={14} />
          </View>
        ))}
      </View>
      <View style={{ gap: 8 }}>
        <Skeleton width="90%" height={12} />
        <Skeleton width="100%" height={12} />
        <Skeleton width="60%" height={12} />
      </View>
    </SkeletonGroup>
  );
};

/* ------------------------------------------------------------------ */
/* Request details page                                                */
/* ------------------------------------------------------------------ */

export const RequestDetailsSkeleton = () => {
  const card = useCardStyle();
  const lines = (n: number) =>
    Array.from({ length: n }).map((_, i) => (
      <View
        key={i}
        style={{ flexDirection: "row", justifyContent: "space-between" }}
      >
        <Skeleton width="28%" height={12} />
        <Skeleton width="38%" height={12} />
      </View>
    ));
  return (
    <SkeletonGroup
      label="Loading request details"
      style={{ flex: 1, paddingHorizontal: SIDE, paddingTop: 8, gap: 14 }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Skeleton width={88} height={26} radius={13} />
        <Skeleton width={90} height={11} />
      </View>
      <View style={[card, { padding: 16, gap: 12 }]}>
        <Skeleton width={70} height={14} />
        <Skeleton width="70%" height={16} />
        <Skeleton width="35%" height={14} />
        {lines(4)}
      </View>
      <View style={[card, { padding: 16, gap: 12 }]}>
        <Skeleton width={80} height={14} />
        {lines(3)}
      </View>
      <View style={[card, { padding: 16, gap: 12 }]}>
        <Skeleton width={110} height={14} />
        <Skeleton width="50%" height={16} />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Skeleton width={96} height={40} radius={12} />
          <Skeleton width={96} height={40} radius={12} />
        </View>
      </View>
    </SkeletonGroup>
  );
};

/* ------------------------------------------------------------------ */
/* Request to rent (form)                                              */
/* ------------------------------------------------------------------ */

export const RequestFormSkeleton = () => {
  const card = useCardStyle();
  return (
    <SkeletonGroup
      label="Loading"
      style={{ flex: 1, paddingHorizontal: SIDE, paddingTop: 10, gap: 18 }}
    >
      <View style={[card, { flexDirection: "row", gap: 14, padding: 12 }]}>
        <Skeleton width={72} height={72} radius={14} />
        <View style={{ flex: 1, gap: 8, justifyContent: "center" }}>
          <Skeleton width="80%" height={14} />
          <Skeleton width="50%" height={11} />
          <Skeleton width="35%" height={14} />
        </View>
      </View>
      {[0, 1].map((i) => (
        <View key={i} style={{ gap: 8 }}>
          <Skeleton width={110} height={12} />
          <Skeleton height={52} radius={14} />
        </View>
      ))}
      <View style={{ gap: 8 }}>
        <Skeleton width={150} height={12} />
        <Skeleton height={96} radius={14} />
      </View>
      <Skeleton height={54} radius={16} style={{ marginTop: 6 }} />
    </SkeletonGroup>
  );
};

/* ------------------------------------------------------------------ */
/* List an item (checking KYC / loading the listing to edit)           */
/* ------------------------------------------------------------------ */

export const ListItemFormSkeleton = () => (
  <SkeletonGroup
    label="Loading"
    style={{ alignSelf: "stretch", gap: 18, paddingTop: 10 }}
  >
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <Skeleton width={40} height={40} radius={20} />
      <Skeleton width={140} height={18} />
    </View>
    <Skeleton height={6} radius={3} />
    <Skeleton height={150} radius={20} />
    {[0, 1, 2].map((i) => (
      <View key={i} style={{ gap: 8 }}>
        <Skeleton width={110} height={12} />
        <Skeleton height={52} radius={14} />
      </View>
    ))}
    <Skeleton height={54} radius={16} style={{ marginTop: 6 }} />
  </SkeletonGroup>
);
