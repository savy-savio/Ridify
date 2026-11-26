import { router } from "expo-router";
import { useState } from "react";
import { FlatList, RefreshControl } from "react-native";
import { useC, FixedTop, Header, Screen, Search, State } from "../../components/admin/ui";
import { InspectionCard } from "../../components/admin/inspection-card";
import { Inspection } from "../../lib/api/admin";
import { useAdmin } from "../../store/admin-store";

export default function InspectionsScreen() {
  const C = useC();
  const inspections = useAdmin((s) => s.inspections);
  const loading = useAdmin((s) => s.loading);
  const error = useAdmin((s) => s.error);
  const load = useAdmin((s) => s.load);
  const [q, setQ] = useState("");

  const all = (Array.isArray(inspections) ? inspections : []).filter((i): i is Inspection => !!i && !!i.id);
  const needle = q.trim().toLowerCase();
  const rows = all.filter((i) =>
    `${i.property?.title ?? ""} ${i.property?.address ?? ""} ${i.inspector?.name ?? ""} ${i.inspector?.email ?? ""} ${i.inspector?.phone ?? ""}`
      .toLowerCase()
      .includes(needle),
  );

  return (
    <Screen>
      <FixedTop>
        <Header
          back
          eyebrow={`${all.length} ${all.length === 1 ? "request" : "requests"}`}
          title="Inspections"
        />
        <Search value={q} onChange={setQ} placeholder="Search property or inspector" />
      </FixedTop>

      <FlatList
        data={rows}
        keyExtractor={(i) => i.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 28, gap: 14 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={C.orange} />}
        ListEmptyComponent={
          <State
            loading={loading}
            error={error}
            empty
            emptyText={q ? "No inspections match your search." : "No inspection requests yet."}
            retry={load}
            children={null}
          />
        }
        renderItem={({ item }) => (
          <InspectionCard
            item={item}
            onPress={() => item.property?.id && router.push(`/admin/property/${item.property.id}` as any)}
          />
        )}
      />
    </Screen>
  );
}