pub mod api;
pub mod quick;
pub mod quota;
mod trust;
mod web;
use base64::Engine;
use serde::Serialize;
use serde_json::{json, Value};
use std::{
    env, fs,
    io::{BufRead, BufReader, Write},
    os::windows::{
        io::{AsRawHandle, FromRawHandle, OwnedHandle},
        process::CommandExt,
    },
    path::{Path, PathBuf},
    process::{Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc, Arc, Mutex,
    },
    thread,
    time::{Duration, Instant},
};
use tauri::ipc::Channel;
use web::{SearchMode, Update};
use windows_sys::Win32::System::JobObjects::*;

fn home() -> PathBuf {
    PathBuf::from(env::var_os("USERPROFILE").unwrap_or_default())
}
const MISSING: &str = "@install";
const BLOCKED: &str = "@unverified";
fn find(name: &str) -> Result<trust::Verified, &'static str> {
    let mut error = MISSING;
    let exe = match name {
        "codex" => "codex.exe",
        "agy" => "agy.exe",
        "claude" => "claude.exe",
        _ => return Err(MISSING),
    };
    let mut dirs: Vec<PathBuf> = env::split_paths(&env::var_os("PATH").unwrap_or_default())
        .filter(|p| p.is_absolute())
        .collect();
    dirs.extend([
        home().join(".local/bin"),
        home().join("AppData/Local/agy/bin"),
        home().join("AppData/Roaming/npm"),
    ]);
    for dir in dirs {
        let path = dir.join(exe);
        if path.is_file() {
            if let Some(cli) = trust::verify(name, &path) {
                return Ok(cli);
            }
            error = BLOCKED;
        }
        if name == "codex" {
            for sub in ["bin", "codex"] {
                let p=dir.join("node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc").join(sub).join(exe);
                if p.is_file() {
                    if let Some(cli) = trust::verify(name, &p) {
                        return Ok(cli);
                    }
                    error = BLOCKED;
                }
            }
        }
        if name == "claude" {
            let p=dir.join("node_modules/@anthropic-ai/claude-code/node_modules/@anthropic-ai/claude-code-win32-x64/claude.exe");
            if p.is_file() {
                if let Some(cli) = trust::verify(name, &p) {
                    return Ok(cli);
                }
                error = BLOCKED;
            }
        }
    }
    Err(error)
}
fn hidden(path: &Path) -> Command {
    let mut c = Command::new(path);
    c.creation_flags(0x08000000)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    c
}
#[tauri::command]
pub async fn installed() -> Result<Inventory, String> {
    tauri::async_runtime::spawn_blocking(inventory)
        .await
        .map_err(|e| e.to_string())
}

#[derive(Serialize, Default)]
pub struct Inventory {
    ready: Vec<String>,
    blocked: Vec<String>,
}

fn inventory() -> Inventory {
    let mut result = Inventory::default();
    for name in ["codex", "agy", "claude"] {
        match find(name) {
            Ok(_) => result.ready.push(name.into()),
            Err(BLOCKED) => result.blocked.push(name.into()),
            _ => {}
        }
    }
    result.ready.extend(api::configured());
    result
}
#[derive(Serialize)]
pub struct Model {
    id: String,
    label: String,
    levels: Vec<String>,
    default_effort: Option<String>,
    vision: bool,
}
fn valid(s: &str) -> bool {
    s.len() <= 140
        && !s.starts_with('-')
        && s.chars()
            .all(|x| x.is_ascii_alphanumeric() || "._:/-".contains(x))
}
// Catalog model IDs may contain `~` and `@`; API requests never touch a shell.
fn valid_model(s: &str) -> bool {
    !s.is_empty()
        && s.len() <= 140
        && !s.starts_with('-')
        && s.chars()
            .all(|x| x.is_ascii_alphanumeric() || "._:/-~@".contains(x))
}
fn claude_models(message: Option<&Value>) -> Vec<Model> {
    let effort = env::var("CLAUDE_CODE_EFFORT_LEVEL").ok();
    let mut list: Vec<Model> = message
        .and_then(|m| m["response"]["response"]["models"].as_array())
        .into_iter()
        .flatten()
        .filter_map(|m| {
            let id = m["value"]
                .as_str()
                .filter(|id| *id != "default" && valid(id))?;
            let name = m["displayName"]
                .as_str()
                .filter(|s| !s.is_empty())
                .unwrap_or(id);
            let label = if name.to_ascii_lowercase().starts_with("claude ") {
                name.to_owned()
            } else {
                format!("Claude {name}")
            };
            let levels = m["supportedEffortLevels"]
                .as_array()
                .into_iter()
                .flatten()
                .filter_map(Value::as_str)
                .map(str::to_owned)
                .collect();
            Some(Model {
                id: id.into(),
                label,
                levels,
                default_effort: effort.clone(),
                vision: false,
            })
        })
        .collect();
    if list.is_empty() {
        for id in ["sonnet", "opus", "haiku"] {
            list.push(Model {
                id: id.into(),
                label: format!("Claude {}{}", id[..1].to_uppercase(), &id[1..]),
                default_effort: effort.clone(),
                levels: ["low", "medium", "high", "xhigh", "max"]
                    .into_iter()
                    .map(str::to_owned)
                    .collect(),
                vision: false,
            })
        }
    }
    list
}
#[tauri::command]
pub async fn models(provider: String) -> Vec<Model> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut list = vec![];
        if provider == "codex" {
            let folder = env::var_os("CODEX_HOME")
                .map(PathBuf::from)
                .unwrap_or_else(|| home().join(".codex"));
            if let Some(v) = fs::read(folder.join("models_cache.json"))
                .ok()
                .and_then(|v| serde_json::from_slice::<Value>(&v).ok())
            {
                for m in v["models"].as_array().into_iter().flatten() {
                    if m["visibility"] == "list" {
                        if let Some(id) = m["slug"].as_str().filter(|s| valid(s)) {
                            list.push(Model {
                                id: id.into(),
                                label: m["display_name"].as_str().unwrap_or(id).into(),
                                default_effort: m["default_reasoning_level"]
                                    .as_str()
                                    .map(str::to_owned),
                                levels: m["supported_reasoning_levels"]
                                    .as_array()
                                    .into_iter()
                                    .flatten()
                                    .filter_map(|entry| entry["effort"].as_str())
                                    .map(str::to_owned)
                                    .collect(),
                                vision: true,
                            });
                        }
                    }
                }
            }
        } else if provider == "agy" {
            if let Some(mut child) = find("agy")
                .ok()
                .and_then(|p| hidden(&p.path).arg("models").spawn().ok())
            {
                let now = Instant::now();
                while matches!(child.try_wait(), Ok(None)) {
                    if now.elapsed().as_secs() > 12 {
                        let _ = child.kill();
                        break;
                    }
                    thread::sleep(Duration::from_millis(80));
                }
                if let Ok(out) = child.wait_with_output() {
                    for line in String::from_utf8_lossy(&out.stdout).lines() {
                        if let Some((id, label)) = line.split_once('\t') {
                            if valid(id) {
                                list.push(Model {
                                    id: id.into(),
                                    label: label.trim().into(),
                                    levels: vec![],
                                    default_effort: None,
                                    vision: false,
                                })
                            }
                        }
                    }
                }
            }
        } else if provider == "claude" {
            list = claude_models(metadata("claude", false).as_ref());
        } else {
            list = api::models(&provider);
        }
        list
    })
    .await
    .unwrap_or_default()
}

// A job keeps cancellation scoped to the process tree we created.
struct Job(OwnedHandle);
impl Job {
    fn new() -> Result<Self, String> {
        unsafe {
            let h = CreateJobObjectW(std::ptr::null(), std::ptr::null());
            if h.is_null() {
                return Err("@error".into());
            }
            let job = Self(OwnedHandle::from_raw_handle(h));
            let mut limits: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
            limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            if SetInformationJobObject(
                h,
                JobObjectExtendedLimitInformation,
                &limits as *const _ as _,
                std::mem::size_of_val(&limits) as u32,
            ) == 0
            {
                return Err("@error".into());
            }
            Ok(job)
        }
    }

    fn spawn(&self, cmd: &mut Command) -> Result<std::process::Child, String> {
        let mut child = cmd.spawn().map_err(|e| format!("@error {e}"))?;
        if unsafe { AssignProcessToJobObject(self.0.as_raw_handle(), child.as_raw_handle()) } == 0 {
            let _ = child.kill();
            let _ = child.wait();
            return Err("@error".into());
        }
        Ok(child)
    }
}

fn reported_default(provider: &str, message: &Value) -> Option<String> {
    if provider == "codex" {
        let model = message["result"]["data"]
            .as_array()?
            .iter()
            .find(|m| m["isDefault"] == true)?;
        return model["displayName"]
            .as_str()
            .filter(|s| !s.is_empty())
            .or_else(|| model["id"].as_str())
            .map(str::to_owned);
    }
    if message["type"] == "system" && message["subtype"] == "init" {
        return message["model"].as_str().map(str::to_owned);
    }
    let info = &message["response"]["response"];
    let item = info["models"]
        .as_array()?
        .iter()
        .find(|m| m["value"] == "default" || m["isDefault"] == true)?;
    for field in ["displayName", "description", "value"] {
        let Some(text) = item[field].as_str() else {
            continue;
        };
        let words = text
            .split(|c: char| !c.is_ascii_alphanumeric() && c != '.')
            .filter(|s| !s.is_empty())
            .collect::<Vec<_>>();
        for (i, word) in words.iter().enumerate() {
            if let Some(name) = ["Opus", "Sonnet", "Haiku", "Fable"]
                .iter()
                .find(|name| name.eq_ignore_ascii_case(word))
            {
                let version = words
                    .get(i + 1)
                    .map(|s| s.trim_end_matches('.'))
                    .filter(|s| s.parse::<f32>().is_ok());
                return Some(match version {
                    Some(v) => format!("Claude {name} {v}"),
                    None => format!("Claude {name}"),
                });
            }
        }
    }
    None
}

// Request catalog metadata only. No prompt or conversation turn is sent.
fn read_default(provider: &str) -> Option<String> {
    if provider == "agy" {
        let settings = fs::read(home().join(".gemini/antigravity-cli/settings.json")).ok()?;
        let data: Value = serde_json::from_slice(&settings).ok()?;
        return data["model"]
            .as_str()
            .filter(|s| !s.trim().is_empty())
            .map(str::to_owned);
    }
    let message = metadata(provider, false)?;
    reported_default(provider, &message)
}

fn metadata(provider: &str, usage: bool) -> Option<Value> {
    let dir = tempfile::tempdir().ok()?;
    let cli = find(provider).ok()?;
    let mut cmd = hidden(&cli.path);
    cmd.current_dir(dir.path())
        .stdin(Stdio::piped())
        .stderr(Stdio::null());
    let mut messages = match provider {
        "agy" if usage => {
            cmd.args(["usage", "--json"]);
            vec![]
        }
        "codex" => {
            cmd.args(["app-server", "--disable", "hooks"]);
            vec![
                json!({"id":1,"method":"initialize","params":{"clientInfo":{"name":"pirilti","title":"Pirilti","version":env!("CARGO_PKG_VERSION")}}}),
                json!({"method":"initialized"}),
                json!({"id":2,"method":if usage {"account/rateLimits/read"} else {"model/list"},"params":{}}),
            ]
        }
        "claude" => {
            cmd.args([
                "-p",
                "--input-format",
                "stream-json",
                "--output-format",
                "stream-json",
                "--verbose",
                "--tools",
                "",
                "--no-session-persistence",
                "--strict-mcp-config",
                "--setting-sources",
                "",
            ]);
            vec![
                json!({"type":"control_request","request_id":"models","request":{"subtype":"initialize"}}),
            ]
        }
        _ => return None,
    };
    if usage && provider == "claude" {
        messages.push(json!({"type":"control_request","request_id":"quota","request":{"subtype":"get_usage","skip_behaviors":true}}));
    }
    let job = Job::new().ok()?;
    let mut child = job.spawn(&mut cmd).ok()?;
    let mut input = child.stdin.take()?;
    let output = child.stdout.take()?;
    for message in messages {
        writeln!(input, "{message}").ok()?;
    }
    let (tx, rx) = mpsc::channel();
    let provider = provider.to_owned();
    thread::spawn(move || {
        if provider == "agy" {
            if let Ok(value) = serde_json::from_reader::<_, Value>(output) {
                let _ = tx.send(value);
            }
            return;
        }
        for line in BufReader::new(output).lines().map_while(Result::ok) {
            let Ok(message) = serde_json::from_str::<Value>(&line) else {
                continue;
            };
            let done = match provider.as_str() {
                "codex" => message["id"] == 2,
                "claude" if usage => {
                    message["response"]["request_id"] == "quota" || message["request_id"] == "quota"
                }
                "claude" => {
                    reported_default(&provider, &message).is_some()
                        || message["response"]["request_id"] == "models"
                }
                _ => reported_default(&provider, &message).is_some(),
            };
            if done {
                let _ = tx.send(message);
                break;
            }
        }
    });
    let name = rx.recv_timeout(Duration::from_secs(8)).ok();
    drop(input);
    drop(job);
    let _ = child.wait();
    name
}

#[tauri::command]
pub async fn default_model(provider: String) -> Option<String> {
    tauri::async_runtime::spawn_blocking(move || {
        if matches!(provider.as_str(), "codex" | "agy" | "claude") {
            read_default(&provider)
        } else {
            api::default_model(&provider)
        }
    })
    .await
    .ok()
    .flatten()
}

#[test]
fn explicit_defaults() {
    let catalog = json!({"result":{"data":[{"id":"first"},{"id":"second","isDefault":true}]}});
    assert_eq!(
        reported_default("codex", &catalog).as_deref(),
        Some("second")
    );
    let claude = json!({"response":{"response":{"models":[{"value":"default","description":"Default (currently Sonnet 4.6)"}]}}});
    assert_eq!(
        reported_default("claude", &claude).as_deref(),
        Some("Claude Sonnet 4.6")
    );
    assert!(reported_default("claude", &json!({})).is_none());
}

#[test]
fn claude_model_catalog() {
    let message = json!({"response":{"response":{"models":[
        {"value":"default","resolvedModel":"claude-opus-5-6","displayName":"Default (recommended)","description":"Opus 5.6 · For complex work and everyday tasks","supportedEffortLevels":["low","medium","high","xhigh","max"]},
        {"value":"opus","resolvedModel":"claude-opus-5-6","displayName":"Opus 5.6","supportedEffortLevels":["low","medium","high","xhigh","max"]},
        {"value":"claude-opus-4-6","resolvedModel":"claude-opus-4-6","displayName":"Opus 4.6","supportedEffortLevels":["low","medium","high","max"]},
        {"value":"claude-haiku-4-5-20251001","resolvedModel":"claude-haiku-4-5-20251001","displayName":"Haiku 4.5"}
    ]}}});
    let list = claude_models(Some(&message));
    let ids = list.iter().map(|m| m.id.as_str()).collect::<Vec<_>>();
    assert_eq!(ids, ["opus", "claude-opus-4-6", "claude-haiku-4-5-20251001"]);
    assert_eq!(list[0].label, "Claude Opus 5.6");
    assert_eq!(
        list[0].levels.iter().map(String::as_str).collect::<Vec<_>>(),
        ["low", "medium", "high", "xhigh", "max"]
    );
    assert_eq!(list[1].label, "Claude Opus 4.6");
    assert_eq!(
        list[1].levels.iter().map(String::as_str).collect::<Vec<_>>(),
        ["low", "medium", "high", "max"]
    );
    assert!(list[2].levels.is_empty());
    let fallback = claude_models(None);
    assert_eq!(
        fallback.iter().map(|m| m.id.as_str()).collect::<Vec<_>>(),
        ["sonnet", "opus", "haiku"]
    );
}
#[test]
#[ignore = "requires installed providers"]
fn local_defaults() {
    for p in inventory().ready {
        println!("{p}: {:?}", read_default(&p));
    }
}

#[derive(Default)]
pub struct Active(Mutex<Option<(u32, Arc<AtomicBool>)>>);
#[tauri::command]
pub fn cancel(id: u32, state: tauri::State<Active>) {
    if let Some((current, flag)) = &*state.0.lock().unwrap() {
        if *current == id {
            flag.store(true, Ordering::Release)
        }
    }
}
#[derive(serde::Deserialize)]
pub struct Request {
    provider: String,
    search: SearchMode,
    name: Option<String>,
    model: String,
    effort: Option<String>,
    prompt: String,
    #[serde(default)]
    images: Vec<String>,
    id: u32,
}
#[tauri::command]
pub async fn ask(
    req: Request,
    output: Channel<Update>,
    state: tauri::State<'_, Active>,
    warm: tauri::State<'_, quick::Warm>,
) -> Result<String, String> {
    let flag = Arc::new(AtomicBool::new(false));
    let id = req.id;
    if let Some((_, old)) = state.0.lock().unwrap().replace((id, flag.clone())) {
        old.store(true, Ordering::Release)
    }
    let prepared = warm.take();
    let result =
        tauri::async_runtime::spawn_blocking(move || run(req, flag, output, prepared)).await;
    let mut pending = state.0.lock().unwrap();
    if pending.as_ref().is_some_and(|r| r.0 == id) {
        *pending = None
    }
    result.map_err(|_| "@error")?
}

fn parse(v: &Value, answer: &mut String) -> Result<bool, String> {
    let before = answer.len();
    match v["event"].as_str().or(v["type"].as_str()).unwrap_or("") {
        "step_update" if v["step_update"]["step_type"] == "agent_response" => {
            answer.push_str(v["step_update"]["text_delta"].as_str().unwrap_or_default());
        }
        "result" => {
            let r = &v["result"];
            if r["status"] == "ERROR" || v["is_error"] == true {
                return Err(r["error"]
                    .as_str()
                    .or(r.as_str())
                    .unwrap_or("@error")
                    .into());
            }
            if let Some(t) = r["response"]
                .as_str()
                .or(r.as_str())
                .filter(|x| !x.trim().is_empty())
            {
                *answer = t.to_string();
                return Ok(true);
            }
        }
        "item.completed"
            if v["item"]["type"] == "agent_message" && v["item"]["phase"] != "commentary" =>
        {
            if let Some(t) = v["item"]["text"].as_str() {
                *answer = t.into();
                return Ok(true);
            }
        }
        "turn.failed" => return Err(v["error"]["message"].as_str().unwrap_or("@error").into()),
        "stream_event" if v["event"]["delta"]["type"] == "text_delta" => {
            answer.push_str(v["event"]["delta"]["text"].as_str().unwrap_or_default())
        }
        _ => (),
    }
    Ok(answer.len() != before)
}
const MAX_IMAGES: usize = 8;
const MAX_IMAGE_CHARS: usize = 12_000_000;
const MAX_TOTAL_IMAGE_CHARS: usize = 24_000_000;

/// Decodes base64 image frames and detects each frame's format.
pub(super) fn decode_frames(
    images: &[String],
) -> Result<Vec<(Vec<u8>, &'static str)>, String> {
    if images.is_empty() {
        return Ok(vec![]);
    }
    if images.len() > MAX_IMAGES {
        return Err("@imageSize".into());
    }
    let mut total = 0;
    let mut frames = Vec::with_capacity(images.len());
    for img in images {
        total += img.len();
        if img.len() > MAX_IMAGE_CHARS || total > MAX_TOTAL_IMAGE_CHARS {
            return Err("@imageSize".into());
        }
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(img)
            .map_err(|_| "@imageSize")?;
        let ext = if bytes.starts_with(b"\x89PNG") {
            "png"
        } else if bytes.starts_with(b"\xff\xd8") {
            "jpg"
        } else {
            return Err("@imageSize".into());
        };
        frames.push((bytes, ext));
    }
    Ok(frames)
}

fn decode_images(images: &[String], provider: &str) -> Result<Vec<(Vec<u8>, &'static str)>, String> {
    if images.is_empty() {
        return Ok(vec![]);
    }
    if provider != "codex" {
        return Err("@onlyCodex".into());
    }
    decode_frames(images)
}

fn run(
    req: Request,
    flag: Arc<AtomicBool>,
    output: Channel<Update>,
    prepared: Option<quick::Prepared>,
) -> Result<String, String> {
    let p = req.provider.as_str();
    if req.prompt.len() > 100_000 {
        return Err("@error".into());
    }
    if !matches!(p, "codex" | "agy" | "claude") {
        return api::ask(req, flag, output);
    }
    if !valid(&req.model) {
        return Err("@error".into());
    }
    let effort = req.effort.as_deref().filter(|s| !s.is_empty());
    if let Some(level) = effort {
        if !matches!(p, "claude" | "codex")
            || !matches!(
                level,
                "none"
                    | "minimal"
                    | "low"
                    | "medium"
                    | "high"
                    | "xhigh"
                    | "max"
                    | "ultra"
                    | "persistent"
            )
        {
            return Err("@error".into());
        }
    }
    let mut input = req.search.prompt(p, &req.prompt, req.name.as_deref());
    let cli = if p == "codex" {
        let stream = req.search == SearchMode::Off && req.images.is_empty();
        let ready = quick::acquire(prepared, stream, &flag)?;
        if stream {
            if let Some(session) = ready
                .session
                .and_then(|s| quick::connect(s, &req.model, &flag))
            {
                // After turn/start a failure must never resend the question via exec.
                return session.answer(input, effort, &flag, &output);
            }
        }
        ready.cli
    } else {
        find(p)?
    };
    let dir = tempfile::Builder::new()
        .prefix("pirilti-")
        .tempdir()
        .map_err(|_| "@error")?;
    let mut c = hidden(&cli.path);
    c.current_dir(dir.path()).stdin(Stdio::piped());
    match p {
        "codex" => {
            c.args([
                "exec",
                "--json",
                "--ephemeral",
                "--skip-git-repo-check",
                "--ignore-user-config",
                "--no-read-memories",
                "--no-subagents",
                "--web-search",
                if req.search == SearchMode::Off {
                    "disabled"
                } else {
                    "live"
                },
                "--sandbox",
                "read-only",
                "--disable",
                "shell_tool",
                "--disable",
                "unified_exec",
                "--disable",
                "hooks",
                "--disable",
                "shell_snapshot",
                "--disable",
                "plugins",
                "--disable",
                "apps",
            ]);
        }
        "agy" => {
            c.args([
                "--input-format",
                "stream-json",
                "--output-format",
                "stream-json",
                "--disable-slash-commands",
                "--settings",
                r#"{"toolPermission":"strict","allowNonWorkspaceAccess":false}"#,
            ]);
            input = json!({"event":"user","message":{"content":[{"type":"text","text":input}]}})
                .to_string();
        }
        "claude" => {
            c.args([
                "-p",
                "--output-format",
                "stream-json",
                "--verbose",
                "--include-partial-messages",
                "--no-session-persistence",
                "--strict-mcp-config",
                "--disable-slash-commands",
                "--setting-sources",
                "",
            ]);
            if req.search == SearchMode::Off {
                c.args(["--tools", ""]);
            } else {
                c.args([
                    "--tools",
                    "WebSearch,WebFetch",
                    "--allowedTools",
                    "WebSearch,WebFetch",
                ]);
            }
        }
        _ => return Err("@error".into()),
    }
    if let Some(level) = effort {
        c.arg("--effort").arg(level);
    }
    if !req.model.is_empty() {
        c.arg("--model").arg(req.model);
    }
    for (index, (bytes, ext)) in decode_images(&req.images, p)?.into_iter().enumerate() {
        let file = dir.path().join(format!("image-{}.{ext}", index + 1));
        fs::write(&file, bytes).map_err(|_| "@error")?;
        c.arg("--image").arg(file);
    }
    if p == "codex" {
        c.arg("-");
    }
    let job = Job::new()?;
    if flag.load(Ordering::Acquire) {
        return Err("@error".into());
    }
    let mut child = job.spawn(&mut c)?;
    let mut stdin = child.stdin.take().unwrap();
    thread::spawn(move || {
        let _ = writeln!(stdin, "{input}");
    });
    let stdout = child.stdout.take().unwrap();
    let stderr = child.stderr.take().unwrap();
    let (tx, rx) = mpsc::channel();
    thread::spawn(move || {
        for line in BufReader::new(stdout).lines().map_while(Result::ok) {
            if tx.send(line).is_err() {
                break;
            }
        }
    });
    let err = thread::spawn(move || {
        BufReader::new(stderr)
            .lines()
            .map_while(Result::ok)
            .filter(|s| !s.trim().is_empty() && !s.contains(" WARN "))
            .take(1000)
            .collect::<Vec<_>>()
    });
    let now = Instant::now();
    let mut answer = String::new();
    let mut search = web::Progress::default();
    let timeout = if req.search == SearchMode::Deep {
        480
    } else {
        180
    };
    let mut last_send = Instant::now() - Duration::from_secs(1);
    let mut failure = None;
    loop {
        if flag.load(Ordering::Acquire) {
            return Err("@error".into());
        }
        if now.elapsed().as_secs() >= timeout {
            return Err("@timeout".into());
        }
        match rx.recv_timeout(Duration::from_millis(60)) {
            Ok(line) => {
                if let Ok(v) = serde_json::from_str::<Value>(&line) {
                    if p == "codex" && v["type"] == "turn.completed" && !answer.trim().is_empty() {
                        break;
                    }
                    if v["type"] == "error" {
                        failure = v["message"].as_str().map(str::to_owned);
                    }
                    if let Some(update) = search.observe(&v, req.search)? {
                        answer.clear();
                        let _ = output.send(update);
                    }
                    if parse(&v, &mut answer)?
                        && req.search != SearchMode::Deep
                        && last_send.elapsed().as_millis() >= 40
                    {
                        let _ = output.send(Update::Answer(answer.clone()));
                        last_send = Instant::now();
                    }
                }
            }
            Err(mpsc::RecvTimeoutError::Disconnected) => break,
            Err(_) => (),
        }
    }
    drop(job);
    let _ = child.wait();
    if answer.trim().is_empty() {
        let errors = err.join().unwrap_or_default();
        let detail = failure
            .or_else(|| {
                errors
                    .into_iter()
                    .find(|s| !s.starts_with("WARNING") && !s.starts_with("- "))
            })
            .unwrap_or_default();
        return Err(format!(
            "@error {}",
            detail.chars().take(260).collect::<String>()
        ));
    }
    search.validate(req.search, &answer)?;
    Ok(answer.trim().into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    #[ignore = "uses the selected provider's account quota"]
    fn local_name() {
        let req = Request {
            provider: env::var("PIRILTI_TEST_PROVIDER").unwrap(),
            search: SearchMode::Off,
            name: Some("Deniz".into()),
            id: 1,
            model: String::new(),
            effort: None,
            images: vec![],
            prompt: "Bana kitap okuma alışkanlığı için bir cümlelik öneri verir misin?".into(),
        };
        let answer = run(req, Arc::default(), Channel::new(|_| Ok(())), None).unwrap();
        assert!(answer.contains("Deniz"), "{answer}");
    }
    #[test]
    #[ignore = "uses the selected provider's live web search and account quota"]
    fn local_web_search() {
        let provider = env::var("PIRILTI_TEST_PROVIDER").unwrap();
        let req = Request {
            provider,
            search: SearchMode::Deep,
            name: None,
            id: 1,
            model: String::new(),
            effort: None,
            images: vec![],
            prompt: "Rust dilinin en son kararlı sürümü hangisi? İki kaynağı karşılaştır, en fazla üç cümleyle yanıtla.".into(),
        };
        let output = Channel::new(|event| {
            if let tauri::ipc::InvokeResponseBody::Json(data) = event {
                println!("{data}");
            }
            Ok(())
        });
        let answer = run(req, Arc::default(), output, None).unwrap();
        println!("{answer}");
    }
    #[test]
    fn answers() {
        let mut a = String::new();
        for d in ["Mer", "haba"] {
            assert!(parse(&json!({"event":"step_update","step_update":{"step_type":"agent_response","text_delta":d}}),&mut a).unwrap());
        }
        assert_eq!(a, "Merhaba");
        parse(
            &json!({"type":"item.completed","item":{"type":"agent_message","text":"Tamam"}}),
            &mut a,
        )
        .unwrap();
        assert_eq!(a, "Tamam");
        assert!(parse(
            &json!({"event":"result","result":{"status":"ERROR","error":"quota"}}),
            &mut a
        )
        .is_err());
    }
    #[test]
    fn flags() {
        assert!(!valid("--help"));
        assert!(valid("gpt-6.1-sol"));
    }
    fn b64(bytes: &[u8]) -> String {
        use base64::Engine as _;
        base64::engine::general_purpose::STANDARD.encode(bytes)
    }
    #[test]
    fn decodes_image_frames() {
        let png = b64(b"\x89PNG\r\n\x1a\nrest");
        let jpg = b64(b"\xff\xd8\xffrest");
        let frames = decode_images(&[png, jpg.clone()], "codex").unwrap();
        assert_eq!(frames.len(), 2);
        assert_eq!(frames[0].1, "png");
        assert_eq!(frames[1].1, "jpg");
        assert!(decode_images(&[], "claude").unwrap().is_empty());
        assert_eq!(decode_images(&[jpg.clone()], "agy").unwrap_err(), "@onlyCodex");
        assert_eq!(
            decode_images(&vec![jpg.clone(); MAX_IMAGES + 1], "codex").unwrap_err(),
            "@imageSize"
        );
        assert_eq!(
            decode_images(&[b64(b"GIF89a")], "codex").unwrap_err(),
            "@imageSize"
        );
        assert_eq!(
            decode_images(&["not base64!".into()], "codex").unwrap_err(),
            "@imageSize"
        );
        assert_eq!(
            decode_images(&["A".repeat(MAX_IMAGE_CHARS + 1)], "codex").unwrap_err(),
            "@imageSize"
        );
    }
}
