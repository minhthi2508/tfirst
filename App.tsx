import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type Person = {
  id: string;
  name: string;
  birthYear?: string;
  parentId?: string;
  note?: string;
  gender?: "male" | "female" | "other";
  status?: "alive" | "deceased";
};

type FormState = {
  name: string;
  birthYear: string;
  parentId: string;
  note: string;
  gender: Person["gender"] | "";
  status: Person["status"] | "";
};

const STORAGE_KEY = "genealogy_people_v1";

const defaultForm: FormState = {
  name: "",
  birthYear: "",
  parentId: "",
  note: "",
  gender: "",
  status: "",
};

const initialPeople: Person[] = [
  {
    id: "founder-1",
    name: "Nguyễn Văn Minh",
    birthYear: "1945",
    note: "Tổ tiên đời thứ nhất",
    gender: "male",
    status: "deceased",
  },
  {
    id: "member-1",
    name: "Nguyễn Thị Lan",
    birthYear: "1972",
    parentId: "founder-1",
    note: "Con cả",
    gender: "female",
    status: "alive",
  },
];

const createId = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const groupByParent = (people: Person[]) => {
  const ids = new Set(people.map((person) => person.id));
  return people.reduce<Record<string, Person[]>>((acc, person) => {
    const key =
      person.parentId && ids.has(person.parentId) ? person.parentId : "root";
    acc[key] = acc[key] ? [...acc[key], person] : [person];
    return acc;
  }, {});
};

const getParentName = (people: Person[], parentId?: string) => {
  if (!parentId) {
    return "Tổ tiên";
  }
  return people.find((parent) => parent.id === parentId)?.name ?? "Không rõ";
};

const collectDescendants = (people: Person[], rootId: string) => {
  const grouped = groupByParent(people);
  const ids = new Set<string>([rootId]);
  const stack = [rootId];

  while (stack.length) {
    const current = stack.pop();
    if (!current) {
      continue;
    }
    const children = grouped[current] ?? [];
    children.forEach((child) => {
      if (!ids.has(child.id)) {
        ids.add(child.id);
        stack.push(child.id);
      }
    });
  }

  return ids;
};

const FamilyTree = ({ people }: { people: Person[] }) => {
  const grouped = useMemo(() => groupByParent(people), [people]);

  const renderBranch = useCallback(
    (parentId: string, depth: number) => {
      const branch = grouped[parentId] ?? [];
      return branch.map((person) => (
        <View key={person.id} style={[styles.treeRow, { marginLeft: depth * 16 }]}>
          <View style={styles.treeCard}>
            <Text style={styles.treeName}>{person.name}</Text>
            {person.birthYear ? (
              <Text style={styles.treeMeta}>Năm sinh: {person.birthYear}</Text>
            ) : null}
            {person.note ? <Text style={styles.treeNote}>{person.note}</Text> : null}
          </View>
          {renderBranch(person.id, depth + 1)}
        </View>
      ));
    },
    [grouped]
  );

  return <View>{renderBranch("root", 0)}</View>;
};

export default function App() {
  const [people, setPeople] = useState<Person[]>([]);
  const [form, setForm] = useState<FormState>(defaultForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [sortKey, setSortKey] = useState<"recent" | "name" | "birthYear">(
    "recent"
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        setPeople(JSON.parse(stored) as Person[]);
      } else {
        setPeople(initialPeople);
      }
      setLoading(false);
    };

    load();
  }, []);

  useEffect(() => {
    if (loading) {
      return;
    }
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(people));
  }, [loading, people]);

  useEffect(() => {
    if (branchFilter === "all") {
      return;
    }
    const exists = people.some((person) => person.id === branchFilter);
    if (!exists) {
      setBranchFilter("all");
    }
  }, [branchFilter, people]);

  const onChange = (field: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const onSubmit = () => {
    if (!form.name.trim()) {
      Alert.alert("Thiếu thông tin", "Vui lòng nhập họ tên.");
      return;
    }

    if (editingId) {
      setPeople((prev) =>
        prev.map((person) =>
          person.id === editingId
            ? {
                ...person,
                name: form.name.trim(),
                birthYear: form.birthYear.trim() || undefined,
                parentId:
                  form.parentId && form.parentId !== editingId
                    ? form.parentId
                    : undefined,
                note: form.note.trim() || undefined,
                gender: form.gender || undefined,
                status: form.status || undefined,
              }
            : person
        )
      );
      setEditingId(null);
    } else {
      const nextPerson: Person = {
        id: createId(),
        name: form.name.trim(),
        birthYear: form.birthYear.trim() || undefined,
        parentId: form.parentId || undefined,
        note: form.note.trim() || undefined,
        gender: form.gender || undefined,
        status: form.status || undefined,
      };

      setPeople((prev) => [nextPerson, ...prev]);
    }
    setForm(defaultForm);
  };

  const onEdit = (person: Person) => {
    setEditingId(person.id);
    setForm({
      name: person.name,
      birthYear: person.birthYear ?? "",
      parentId: person.parentId ?? "",
      note: person.note ?? "",
      gender: person.gender ?? "",
      status: person.status ?? "",
    });
  };

  const onCancelEdit = () => {
    setEditingId(null);
    setForm(defaultForm);
  };

  const onDelete = (person: Person) => {
    Alert.alert(
      "Xoá thành viên",
      `Bạn có chắc muốn xoá ${person.name}?`,
      [
        { text: "Huỷ", style: "cancel" },
        {
          text: "Xoá",
          style: "destructive",
          onPress: () =>
            setPeople((prev) =>
              prev
                .filter((item) => item.id !== person.id)
                .map((item) =>
                  item.parentId === person.id ? { ...item, parentId: undefined } : item
                )
            ),
        },
      ]
    );
  };

  const selectableParents = people.filter((person) => person.id !== editingId);

  const stats = useMemo(() => {
    const total = people.length;
    const roots = people.filter((person) => !person.parentId).length;
    const branches = new Set(people.map((person) => person.parentId ?? person.id)).size;
    return { total, roots, branches };
  }, [people]);

  const filteredPeople = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    let data = people;

    if (keyword) {
      data = data.filter((person) =>
        [person.name, person.note, person.birthYear]
          .filter(Boolean)
          .some((value) => value?.toLowerCase().includes(keyword))
      );
    }

    if (branchFilter !== "all") {
      const branchIds = collectDescendants(people, branchFilter);
      data = data.filter((person) => branchIds.has(person.id));
    }

    if (sortKey === "name") {
      return [...data].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortKey === "birthYear") {
      return [...data].sort(
        (a, b) => Number(a.birthYear ?? 0) - Number(b.birthYear ?? 0)
      );
    }
    return data;
  }, [people, searchTerm, branchFilter, sortKey]);

  const treePeople = useMemo(() => {
    if (branchFilter === "all" && !searchTerm.trim()) {
      return people;
    }
    return filteredPeople;
  }, [branchFilter, filteredPeople, people, searchTerm]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style={Platform.OS === "ios" ? "dark" : "auto"} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Quản lý gia phả</Text>
        <Text style={styles.subtitle}>
          Theo dõi thành viên, quan hệ cha/mẹ và tình trạng hiện tại trên web hoặc
          thiết bị di động.
        </Text>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Tổng thành viên</Text>
            <Text style={styles.statValue}>{stats.total}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Tổ tiên gốc</Text>
            <Text style={styles.statValue}>{stats.roots}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Nhánh gia đình</Text>
            <Text style={styles.statValue}>{stats.branches}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            {editingId ? "Cập nhật thành viên" : "Thêm thành viên"}
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Họ và tên"
            value={form.name}
            onChangeText={(value) => onChange("name", value)}
          />
          <TextInput
            style={styles.input}
            placeholder="Năm sinh"
            keyboardType="number-pad"
            value={form.birthYear}
            onChangeText={(value) => onChange("birthYear", value)}
          />
          <TextInput
            style={styles.input}
            placeholder="Ghi chú"
            value={form.note}
            onChangeText={(value) => onChange("note", value)}
          />

          <Text style={styles.fieldLabel}>Giới tính</Text>
          <View style={styles.chipRow}>
            {[
              { label: "Nam", value: "male" },
              { label: "Nữ", value: "female" },
              { label: "Khác", value: "other" },
            ].map((item) => (
              <Pressable
                key={item.value}
                style={[
                  styles.chip,
                  form.gender === item.value && styles.chipActive,
                ]}
                onPress={() => onChange("gender", item.value)}
              >
                <Text
                  style={[
                    styles.chipText,
                    form.gender === item.value && styles.chipTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.fieldLabel}>Tình trạng</Text>
          <View style={styles.chipRow}>
            {[
              { label: "Còn sống", value: "alive" },
              { label: "Đã mất", value: "deceased" },
            ].map((item) => (
              <Pressable
                key={item.value}
                style={[
                  styles.chip,
                  form.status === item.value && styles.chipActive,
                ]}
                onPress={() => onChange("status", item.value)}
              >
                <Text
                  style={[
                    styles.chipText,
                    form.status === item.value && styles.chipTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.fieldLabel}>Chọn cha/mẹ (tuỳ chọn)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Pressable
              style={[
                styles.parentChip,
                !form.parentId && styles.parentChipActive,
              ]}
              onPress={() => onChange("parentId", "")}
            >
              <Text
                style={[
                  styles.parentChipText,
                  !form.parentId && styles.parentChipTextActive,
                ]}
              >
                Không chọn
              </Text>
            </Pressable>
            {selectableParents.map((person) => (
              <Pressable
                key={person.id}
                style={[
                  styles.parentChip,
                  form.parentId === person.id && styles.parentChipActive,
                ]}
                onPress={() => onChange("parentId", person.id)}
              >
                <Text
                  style={[
                    styles.parentChipText,
                    form.parentId === person.id && styles.parentChipTextActive,
                  ]}
                >
                  {person.name}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <View style={styles.actionRow}>
            <Pressable style={styles.primaryButton} onPress={onSubmit}>
              <Text style={styles.primaryButtonText}>
                {editingId ? "Lưu thay đổi" : "Lưu thành viên"}
              </Text>
            </Pressable>
            {editingId ? (
              <Pressable style={styles.secondaryButton} onPress={onCancelEdit}>
                <Text style={styles.secondaryButtonText}>Huỷ</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Bộ lọc & danh sách</Text>
          <TextInput
            style={styles.input}
            placeholder="Tìm theo tên, năm sinh, ghi chú..."
            value={searchTerm}
            onChangeText={setSearchTerm}
          />

          <Text style={styles.fieldLabel}>Sắp xếp</Text>
          <View style={styles.chipRow}>
            {[
              { label: "Mới nhất", value: "recent" },
              { label: "Theo tên", value: "name" },
              { label: "Theo năm sinh", value: "birthYear" },
            ].map((item) => (
              <Pressable
                key={item.value}
                style={[styles.chip, sortKey === item.value && styles.chipActive]}
                onPress={() => setSortKey(item.value as typeof sortKey)}
              >
                <Text
                  style={[
                    styles.chipText,
                    sortKey === item.value && styles.chipTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.fieldLabel}>Lọc theo nhánh</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Pressable
              style={[styles.parentChip, branchFilter === "all" && styles.parentChipActive]}
              onPress={() => setBranchFilter("all")}
            >
              <Text
                style={[
                  styles.parentChipText,
                  branchFilter === "all" && styles.parentChipTextActive,
                ]}
              >
                Tất cả
              </Text>
            </Pressable>
            {people
              .filter((person) => !person.parentId)
              .map((person) => (
                <Pressable
                  key={person.id}
                  style={[
                    styles.parentChip,
                    branchFilter === person.id && styles.parentChipActive,
                  ]}
                  onPress={() => setBranchFilter(person.id)}
                >
                  <Text
                    style={[
                      styles.parentChipText,
                      branchFilter === person.id && styles.parentChipTextActive,
                    ]}
                  >
                    {person.name}
                  </Text>
                </Pressable>
              ))}
          </ScrollView>

          {filteredPeople.length === 0 ? (
            <Text style={styles.emptyState}>Chưa có dữ liệu.</Text>
          ) : (
            filteredPeople.map((person) => (
              <View key={person.id} style={styles.card}>
                <View>
                  <Text style={styles.cardName}>{person.name}</Text>
                  {person.birthYear ? (
                    <Text style={styles.cardMeta}>Năm sinh: {person.birthYear}</Text>
                  ) : null}
                  {person.gender ? (
                    <Text style={styles.cardMeta}>
                      Giới tính:{" "}
                      {person.gender === "male"
                        ? "Nam"
                        : person.gender === "female"
                        ? "Nữ"
                        : "Khác"}
                    </Text>
                  ) : null}
                  {person.status ? (
                    <Text style={styles.cardMeta}>
                      Tình trạng: {person.status === "alive" ? "Còn sống" : "Đã mất"}
                    </Text>
                  ) : null}
                  {person.note ? (
                    <Text style={styles.cardNote}>{person.note}</Text>
                  ) : null}
                </View>
                <Text style={styles.cardMeta}>
                  {person.parentId
                    ? `Con của: ${getParentName(people, person.parentId)}`
                    : "Tổ tiên"}
                </Text>
                <View style={styles.cardActions}>
                  <Pressable style={styles.cardActionButton} onPress={() => onEdit(person)}>
                    <Text style={styles.cardActionText}>Sửa</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.cardActionButton, styles.cardActionDelete]}
                    onPress={() => onDelete(person)}
                  >
                    <Text style={[styles.cardActionText, styles.cardActionDeleteText]}>
                      Xoá
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Cây gia phả</Text>
          {treePeople.length === 0 ? (
            <Text style={styles.emptyState}>Chưa có dữ liệu.</Text>
          ) : (
            <FamilyTree people={treePeople} />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f4f7fb",
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#1f2937",
  },
  subtitle: {
    fontSize: 15,
    color: "#4b5563",
    marginTop: 8,
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 14,
    shadowColor: "#111827",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  statLabel: {
    fontSize: 12,
    color: "#6b7280",
  },
  statValue: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    marginTop: 6,
  },
  section: {
    marginTop: 20,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    shadowColor: "#111827",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: "#374151",
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    marginBottom: 12,
    backgroundColor: "#f9fafb",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    backgroundColor: "#f9fafb",
  },
  chipActive: {
    backgroundColor: "#dbeafe",
    borderColor: "#60a5fa",
  },
  chipText: {
    fontSize: 13,
    color: "#374151",
  },
  chipTextActive: {
    color: "#1d4ed8",
    fontWeight: "600",
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  primaryButton: {
    marginTop: 12,
    backgroundColor: "#2563eb",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    flex: 1,
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
  secondaryButton: {
    marginTop: 12,
    backgroundColor: "#f3f4f6",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    flex: 1,
  },
  secondaryButtonText: {
    color: "#111827",
    fontSize: 16,
    fontWeight: "600",
  },
  card: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    backgroundColor: "#f9fafb",
  },
  cardName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
  },
  cardMeta: {
    fontSize: 13,
    color: "#6b7280",
    marginTop: 4,
  },
  cardNote: {
    fontSize: 13,
    color: "#4b5563",
    marginTop: 6,
  },
  cardActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 12,
  },
  cardActionButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "#e0e7ff",
  },
  cardActionText: {
    color: "#1e3a8a",
    fontSize: 13,
    fontWeight: "600",
  },
  cardActionDelete: {
    backgroundColor: "#fee2e2",
  },
  cardActionDeleteText: {
    color: "#b91c1c",
  },
  emptyState: {
    color: "#6b7280",
    fontStyle: "italic",
  },
  parentChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    backgroundColor: "#f9fafb",
    marginRight: 8,
  },
  parentChipActive: {
    backgroundColor: "#dbeafe",
    borderColor: "#60a5fa",
  },
  parentChipText: {
    fontSize: 13,
    color: "#374151",
  },
  parentChipTextActive: {
    color: "#1d4ed8",
    fontWeight: "600",
  },
  treeRow: {
    marginTop: 8,
  },
  treeCard: {
    borderLeftWidth: 3,
    borderLeftColor: "#93c5fd",
    paddingLeft: 12,
    paddingVertical: 8,
  },
  treeName: {
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
  },
  treeMeta: {
    fontSize: 12,
    color: "#6b7280",
    marginTop: 2,
  },
  treeNote: {
    fontSize: 12,
    color: "#4b5563",
    marginTop: 4,
  },
});
