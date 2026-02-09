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
};

type FormState = {
  name: string;
  birthYear: string;
  parentId: string;
  note: string;
};

const STORAGE_KEY = "genealogy_people_v1";

const defaultForm: FormState = {
  name: "",
  birthYear: "",
  parentId: "",
  note: "",
};

const initialPeople: Person[] = [
  {
    id: "founder-1",
    name: "Nguyễn Văn Minh",
    birthYear: "1945",
    note: "Tổ tiên đời thứ nhất",
  },
  {
    id: "member-1",
    name: "Nguyễn Thị Lan",
    birthYear: "1972",
    parentId: "founder-1",
    note: "Con cả",
  },
];

const createId = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const groupByParent = (people: Person[]) => {
  return people.reduce<Record<string, Person[]>>((acc, person) => {
    const key = person.parentId ?? "root";
    acc[key] = acc[key] ? [...acc[key], person] : [person];
    return acc;
  }, {});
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

  const onChange = (field: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const onSubmit = () => {
    if (!form.name.trim()) {
      Alert.alert("Thiếu thông tin", "Vui lòng nhập họ tên.");
      return;
    }

    const nextPerson: Person = {
      id: createId(),
      name: form.name.trim(),
      birthYear: form.birthYear.trim() || undefined,
      parentId: form.parentId || undefined,
      note: form.note.trim() || undefined,
    };

    setPeople((prev) => [nextPerson, ...prev]);
    setForm(defaultForm);
  };

  const selectableParents = people.filter((person) => person.id !== form.parentId);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style={Platform.OS === "ios" ? "dark" : "auto"} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Quản lý gia phả</Text>
        <Text style={styles.subtitle}>
          Thêm thành viên và xem cấu trúc gia đình trên web hoặc mobile.
        </Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Thêm thành viên</Text>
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

          <Pressable style={styles.primaryButton} onPress={onSubmit}>
            <Text style={styles.primaryButtonText}>Lưu thành viên</Text>
          </Pressable>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Danh sách thành viên</Text>
          {people.length === 0 ? (
            <Text style={styles.emptyState}>Chưa có dữ liệu.</Text>
          ) : (
            people.map((person) => (
              <View key={person.id} style={styles.card}>
                <View>
                  <Text style={styles.cardName}>{person.name}</Text>
                  {person.birthYear ? (
                    <Text style={styles.cardMeta}>Năm sinh: {person.birthYear}</Text>
                  ) : null}
                  {person.note ? (
                    <Text style={styles.cardNote}>{person.note}</Text>
                  ) : null}
                </View>
                <Text style={styles.cardMeta}>
                  {person.parentId
                    ? `Con của: ${
                        people.find((parent) => parent.id === person.parentId)?.name ??
                        ""
                      }`
                    : "Tổ tiên"}
                </Text>
              </View>
            ))
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Cây gia phả</Text>
          {people.length === 0 ? (
            <Text style={styles.emptyState}>Chưa có dữ liệu.</Text>
          ) : (
            <FamilyTree people={people} />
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
  primaryButton: {
    marginTop: 12,
    backgroundColor: "#2563eb",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  primaryButtonText: {
    color: "#ffffff",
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
