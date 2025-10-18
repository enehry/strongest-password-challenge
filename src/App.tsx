import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { PlusCircle, Trash } from "lucide-react";
import { useEffect, useRef, useState, type JSX } from "react";

interface Entry {
  id: number;
  username: string;
  password: string;
  entropy: number;
  strengthLabel: string;
  score: number;
  crackSeconds: number;
  createdAt: string;
}

const STORAGE_KEY = "password_challenge_data_v1";

function estimateEntropy(password: string): number {
  if (!password) return 0;
  let pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/[0-9]/.test(password)) pool += 10;
  if (/[^A-Za-z0-9]/.test(password)) pool += 32;
  const bits = password.length * (pool > 0 ? Math.log2(pool) : 0);
  return bits;
}

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds === 0) return "instant";
  const units: [number, string][] = [
    [365 * 24 * 3600, "year"],
    [24 * 3600, "day"],
    [3600, "hour"],
    [60, "minute"],
    [1, "second"],
  ];
  let remaining = Math.floor(seconds);
  const parts: string[] = [];
  for (const [unitSec, label] of units) {
    if (remaining >= unitSec) {
      const value = Math.floor(remaining / unitSec);
      remaining -= value * unitSec;
      parts.push(`${value} ${label}${value > 1 ? "s" : ""}`);
      if (parts.length >= 2) break;
    }
  }
  return parts.length ? parts.join(", ") : "less than a second";
}

function computeCrackTimeSeconds(
  entropyBits: number,
  guessesPerSecond = 1e9
): number {
  if (entropyBits <= 0) return 0;
  const exponent = entropyBits - 1;
  const log10Seconds =
    exponent * Math.LOG10E * Math.log(2) - Math.log10(guessesPerSecond);
  if (log10Seconds > 308) return Infinity;
  const seconds = Math.pow(10, log10Seconds);
  return seconds;
}

function strengthLabel(entropyBits: number): { label: string; score: number } {
  if (entropyBits < 28) return { label: "Very Weak", score: 10 };
  if (entropyBits < 36) return { label: "Weak", score: 30 };
  if (entropyBits < 60) return { label: "Reasonable", score: 60 };
  if (entropyBits < 128) return { label: "Strong", score: 85 };
  return { label: "Very Strong", score: 100 };
}

export default function PasswordChallenge(): JSX.Element {
  const [username, setUsername] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [errors, setErrors] = useState<string[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [guessesPerSecond, setGuessesPerSecond] = useState<number>(1e9);

  const hasMounted = useRef(false);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        setEntries(JSON.parse(raw));
      } catch (e) {
        console.error("Failed to parse storage", e);
      }
    }
  }, []);

  useEffect(() => {
    if (!hasMounted.current) {
      hasMounted.current = true;
      return; // skip saving on first render
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    console.log("Saved entries to localStorage");
  }, [entries]);

  function addEntry(): void {
    if (!username.trim()) return;

    if (entries.some((e) => e.username === username)) {
      setErrors((s) => [...s, "Username already exists"]);
      return;
    }

    if (password.length < 6) {
      setErrors((s) => [...s, "Password must be at least 6 characters"]);
      return;
    }

    const pwd = password || "";
    const entropy = estimateEntropy(pwd);
    const crackSeconds = computeCrackTimeSeconds(entropy, guessesPerSecond);
    const { label, score } = strengthLabel(entropy);
    const entry: Entry = {
      id: Date.now() + Math.random(),
      username: username.trim(),
      password: pwd,
      entropy: Math.round(entropy),
      strengthLabel: label,
      score,
      crackSeconds,
      createdAt: new Date().toISOString(),
    };
    setEntries((s) => [entry, ...s]);

    setUsername("");
    setPassword("");
    setErrors([]);
  }

  function removeEntry(id: number): void {
    setEntries((s) => s.filter((e) => e.id !== id));
  }

  function clearAll(): void {
    if (!confirm("Clear all entries? This cannot be undone.")) return;
    setEntries([]);
  }

  const best = entries.slice().sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.entropy - a.entropy;
  })[0];

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1">
          <Card className="py-6">
            <CardHeader>
              <CardTitle>Challenge: Create a Strong Password</CardTitle>
              <div className="text-sm font-medium text-primary/80">
                For educational purposes during Gen Z Meet Cybersecurity
              </div>
              <small className="text-xs text-slate-500">
                Developed by Nehry Dedoro
              </small>
              <CardDescription>
                Enter a username and password. The system will estimate how
                strong the password is and how long it would take to crack (with
                the selected guesses/sec).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {errors.map((err, idx) => (
                <div
                  key={idx}
                  className="text-sm text-red-600 bg-red-50 p-2 rounded-sm"
                >
                  * {err}
                </div>
              ))}

              <div>
                <label className="block text-sm mb-1">Username</label>
                <Input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. student01"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <label className="block text-sm mb-1">Password</label>
                  {password && (
                    <span className="text-xs text-stone-500">
                      {password.length ?? 0} characters
                    </span>
                  )}
                </div>

                <Input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Type a password to test"
                  type="password"
                />
                <p className="text-xs mt-1 text-slate-500">
                  Tip: use a mix of upper & lower case letters, numbers, and
                  symbols. Longer is almost always better.
                </p>
              </div>

              <div>
                <label className="block text-sm mb-1">
                  Guesses per second (attacker capability)
                </label>
                <Input
                  type="number"
                  value={guessesPerSecond}
                  onChange={(e) =>
                    setGuessesPerSecond(Number(e.target.value) || 1)
                  }
                  placeholder="1000000000"
                />
                <p className="text-xs mt-1 text-slate-500">
                  Set a higher number for more powerful attackers (e.g., 1e9).
                </p>
              </div>

              <div className="flex gap-2 justify-between">
                <Button onClick={addEntry} className="w-full">
                  <PlusCircle className="mr-2 h-4 w-4" /> Add to leaderboard
                </Button>
              </div>

              <div className="pt-2 border-t mt-2">
                <p className="text-sm">
                  How strength is calculated (simple estimator):
                </p>
                <ul className="text-xs mt-1 list-disc list-inside text-slate-600">
                  <li>
                    Character sets considered: lowercase, uppercase, digits,
                    symbols.
                  </li>
                  <li>Estimated entropy = length × log₂(pool_size).</li>
                  <li>
                    Estimated crack time = average guesses / attacker speed.
                  </li>
                </ul>
              </div>

              <div className="pt-2 border-t mt-2 flex flex-wrap gap-1 items-center justify-between">
                <Button variant="destructive" onClick={clearAll}>
                  <Trash className="mr-2 h-4 w-4" /> Clear All
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-2">
          <div className="mb-4">
            <Card className="">
              <CardHeader>
                <CardTitle>Current Leader</CardTitle>
                <CardDescription>
                  Who has the strongest password so far
                </CardDescription>
              </CardHeader>
              <CardContent>
                {best ? (
                  <div>
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium">{best.username}</div>
                        <div className="text-sm text-slate-500">
                          {best.strengthLabel} — {best.entropy} bits
                        </div>
                      </div>
                      <Badge>{best.score}%</Badge>
                    </div>
                    <p className="text-xs mt-2 text-slate-600">
                      Estimated crack time: {formatTime(best.crackSeconds)}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">
                    No entries yet — be the first to add one!
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
          <Card className="">
            <CardHeader>
              <CardTitle>Leaderboard</CardTitle>
              <CardDescription>
                List of challengers, their password strength and estimated crack
                time
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {entries.length === 0 && (
                  <p className="text-slate-500">
                    No entries yet — add a username and password on the left.
                  </p>
                )}

                {entries.map((e) => (
                  <div
                    key={e.id}
                    className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3 bg-white rounded-lg shadow-sm"
                  >
                    <div>
                      <div className="flex items-center gap-3">
                        <div className="font-medium">{e.username}</div>
                        <Badge>{e.strengthLabel}</Badge>
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        Entropy: {e.entropy} bits — Crack time:{" "}
                        {formatTime(e.crackSeconds)}
                      </div>
                      <div className="mt-2">
                        <Progress value={e.score} className="h-2 w-64" />
                      </div>
                    </div>

                    <div className="flex flex-col items-start sm:items-end gap-2 w-full">
                      <div className="text-xs text-slate-400">
                        Added {new Date(e.createdAt).toLocaleString()}
                      </div>
                      <div className="flex justify-end w-full gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            navigator.clipboard?.writeText(e.password ?? "")
                          }
                        >
                          Copy
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => removeEntry(e.id)}
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="mt-4 text-sm text-slate-500">
            <p>
              Notes for challengers: focus on long passphrases (3+ random
              words), avoid common substitutions (e.g., "P@ssw0rd"), and never
              reuse passwords for real accounts. This demo stores data only in
              your browser's localStorage — nothing is sent to a server.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
