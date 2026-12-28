/* =========================================================================
 * UI FEATURE MODULE & DOM BUILDER CONTRACTS
 * ========================================================================= */
import type { TabKey, ThemeMode } from './ids';

export type DomChild = Node | string | number | false | null | undefined;

export interface ElProps {
  readonly className?: string;
  readonly id?: string;
  readonly text?: string;
  readonly type?: string;
  readonly title?: string;
  readonly hidden?: boolean;
  readonly disabled?: boolean;
  readonly checked?: boolean;
  readonly value?: string;
  readonly attrs?: Readonly<Record<string, string>>;
  readonly dataset?: Readonly<Record<string, string>>;
  readonly onClick?: (ev: MouseEvent) => void;
  readonly onChange?: (ev: Event) => void;
}

export interface FeedbackApi {
  readonly showToast: (message: string) => void;
  readonly reportStorage: (message: string, available: boolean) => void;
}

export interface ShellApi {
  readonly applyTheme: (theme: ThemeMode) => void;
  readonly syncProfileChrome: () => void;
  readonly activateTab: (tabName: TabKey, keepRevision?: boolean) => void;
  readonly toggleRevision: (open: boolean, focus?: boolean) => void;
  readonly bind: () => void;
  readonly getTab: () => TabKey;
}

export interface ChecklistApi {
  readonly render: () => void;
  readonly bind: () => void;
}

export interface NotesApi {
  readonly render: () => void;
  readonly bind: () => void;
}

export interface ErrorLogApi {
  readonly render: () => void;
  readonly bind: () => void;
  readonly hasUnsavedDraft: () => boolean;
  readonly discardProfileState: (profileId: string) => void;
}

export interface CustomViewApi {
  readonly render: () => void;
}

export interface ProfileModalCallbacks {
  readonly onProfileChanged: () => void;
  readonly onProfileDeleted?: (profileId: string) => void;
  readonly onShareCleanTemplate: () => Promise<void>;
  readonly showToast: (message: string) => void;
  readonly hasUnsavedErrorDraft?: () => boolean;
}

export interface ProfileModalApi {
  readonly open: (editCustomId?: string | null) => void;
  readonly close: () => void;
  readonly bind: () => void;
}

export interface ExportApi {
  readonly bind: () => void;
  readonly exportCleanTemplate: () => Promise<void>;
}

export interface AppApi {
  readonly start: () => Promise<void>;
}
