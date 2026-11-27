export type FieldType = "text" | "textarea" | "number" | "date" | "select" | "checkbox"

export interface FormField {
    id: string;
    label: string;
    type: FieldType;
    required: boolean;
    options?: string[];
}

export function parseFields(json: string): FormField[] {
    try {
        return JSON.parse(json);
    } catch {
        return [];
    }
}

export function formatFieldAnswer(field: FormField | undefined, raw: unknown): string {
    if (field?.type === "checkbox") return raw === "true" ? "Yes" : "No";
    if (raw == null || raw === "") return "—";
    return String(raw);
}