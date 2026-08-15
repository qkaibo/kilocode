import * as vscode from "vscode"
import { KiloProvider } from "./KiloProvider"
import type { KiloConnectionService } from "./services/cli-backend"

/**
 * Full-width Multica tasks board in the editor area (not the narrow sidebar).
 * Reuses KiloProvider for Multica IPC; webview surface is `tasks-board`.
 */
export class TasksBoardPanelProvider implements vscode.Disposable {
  public static readonly viewType = "tsbuddy.new.tasksBoardPanel"

  private panel: vscode.WebviewPanel | undefined
  private provider: KiloProvider | undefined

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly connection: KiloConnectionService,
    private readonly context: vscode.ExtensionContext,
    private readonly sidebar: KiloProvider,
  ) {}

  openPanel(): void {
    if (this.panel) {
      this.panel.reveal(vscode.ViewColumn.Active)
      return
    }

    const panel = vscode.window.createWebviewPanel(
      TasksBoardPanelProvider.viewType,
      "任务看板",
      vscode.ViewColumn.Active,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [this.extensionUri],
      },
    )

    panel.iconPath = {
      light: vscode.Uri.joinPath(this.extensionUri, "assets", "icons", "kilo-light.svg"),
      dark: vscode.Uri.joinPath(this.extensionUri, "assets", "icons", "kilo-dark.svg"),
    }

    const provider = new KiloProvider(this.extensionUri, this.connection, this.context, {
      hideTopBar: true,
      surface: "tasks-board",
    })
    provider.setOpenTaskInChatHandler(async (text) => {
      await vscode.commands.executeCommand("tsbuddy.SidebarProvider.focus")
      await this.sidebar.waitForReady()
      this.sidebar.postMessage({ type: "setChatBoxMessage", text })
      this.sidebar.postMessage({ type: "action", action: "focusInput" })
    })
    provider.resolveWebviewPanel(panel)

    this.panel = panel
    this.provider = provider

    panel.onDidDispose(() => {
      provider.dispose()
      this.panel = undefined
      this.provider = undefined
    })
  }

  deserializePanel(panel: vscode.WebviewPanel): void {
    this.panel?.dispose()
    this.panel = panel
    const provider = new KiloProvider(this.extensionUri, this.connection, this.context, {
      hideTopBar: true,
      surface: "tasks-board",
    })
    provider.setOpenTaskInChatHandler(async (text) => {
      await vscode.commands.executeCommand("tsbuddy.SidebarProvider.focus")
      await this.sidebar.waitForReady()
      this.sidebar.postMessage({ type: "setChatBoxMessage", text })
      this.sidebar.postMessage({ type: "action", action: "focusInput" })
    })
    provider.resolveWebviewPanel(panel)
    this.provider = provider
    panel.onDidDispose(() => {
      provider.dispose()
      this.panel = undefined
      this.provider = undefined
    })
  }

  dispose(): void {
    this.panel?.dispose()
    this.provider?.dispose()
    this.panel = undefined
    this.provider = undefined
  }
}
