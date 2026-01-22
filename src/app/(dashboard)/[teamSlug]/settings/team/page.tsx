"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Trash2, UserPlus, Crown, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useToast } from "@/hooks/use-toast"

interface TeamSettingsPageProps {
  params: Promise<{ teamSlug: string }>
}

type TeamMember = {
  id: string
  role: "ADMIN" | "EDITOR"
  user: {
    id: string
    name: string | null
    email: string
    image: string | null
  }
}

type Team = {
  id: string
  name: string
  slug: string
  subdomain: string
  members: TeamMember[]
}

export default function TeamSettingsPage({ params }: TeamSettingsPageProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [resolvedParams, setResolvedParams] = React.useState<{
    teamSlug: string
  } | null>(null)
  const [team, setTeam] = React.useState<Team | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSaving, setIsSaving] = React.useState(false)
  const [showInviteDialog, setShowInviteDialog] = React.useState(false)
  const [inviteEmail, setInviteEmail] = React.useState("")

  React.useEffect(() => {
    params.then(setResolvedParams)
  }, [params])

  React.useEffect(() => {
    if (!resolvedParams) return

    const { teamSlug } = resolvedParams

    async function fetchTeam() {
      try {
        const response = await fetch(
          `/api/teams?slug=${teamSlug}`
        )
        if (response.ok) {
          const data = await response.json()
          setTeam(data)
        }
      } catch (error) {
        console.error("Failed to fetch team:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchTeam()
  }, [resolvedParams])

  async function handleUpdateTeam(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!team) return

    setIsSaving(true)
    const formData = new FormData(event.currentTarget)

    try {
      const response = await fetch(`/api/teams/${team.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          subdomain: formData.get("subdomain"),
        }),
      })

      if (response.ok) {
        const updatedTeam = await response.json()
        setTeam({ ...team, ...updatedTeam })
        toast({
          title: "Saved",
          description: "Team settings have been updated",
        })
        if (updatedTeam.slug !== resolvedParams?.teamSlug) {
          router.push(`/${updatedTeam.slug}/settings/team`)
        }
      } else {
        throw new Error("Failed to update team")
      }
    } catch (error) {
      console.error("Failed to update team:", error)
      toast({
        title: "Error",
        description: "Failed to update team settings",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  async function handleInviteMember() {
    if (!team || !inviteEmail) return

    try {
      const response = await fetch(`/api/teams/${team.id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail }),
      })

      if (response.ok) {
        setShowInviteDialog(false)
        setInviteEmail("")
        toast({
          title: "Invited",
          description: "Team member has been invited",
        })
        router.refresh()
      } else {
        const data = await response.json()
        throw new Error(data.error || "Failed to invite member")
      }
    } catch (error) {
      console.error("Failed to invite member:", error)
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to invite member",
        variant: "destructive",
      })
    }
  }

  async function handleRemoveMember(memberId: string) {
    if (!team) return
    if (!confirm("Are you sure you want to remove this member?")) return

    try {
      const response = await fetch(
        `/api/teams/${team.id}/members/${memberId}`,
        {
          method: "DELETE",
        }
      )

      if (response.ok) {
        setTeam({
          ...team,
          members: team.members.filter((m) => m.id !== memberId),
        })
        toast({
          title: "Removed",
          description: "Team member has been removed",
        })
      } else {
        throw new Error("Failed to remove member")
      }
    } catch (error) {
      console.error("Failed to remove member:", error)
      toast({
        title: "Error",
        description: "Failed to remove member",
        variant: "destructive",
      })
    }
  }

  async function handleChangeRole(memberId: string, newRole: "ADMIN" | "EDITOR") {
    if (!team) return

    try {
      const response = await fetch(
        `/api/teams/${team.id}/members/${memberId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: newRole }),
        }
      )

      if (response.ok) {
        setTeam({
          ...team,
          members: team.members.map((m) =>
            m.id === memberId ? { ...m, role: newRole } : m
          ),
        })
        toast({
          title: "Updated",
          description: "Member role has been updated",
        })
      } else {
        throw new Error("Failed to update role")
      }
    } catch (error) {
      console.error("Failed to update role:", error)
      toast({
        title: "Error",
        description: "Failed to update member role",
        variant: "destructive",
      })
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!team) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-muted-foreground">Team not found</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Team Settings</h1>
        <p className="text-muted-foreground">
          Manage your team settings and members
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>General</CardTitle>
          <CardDescription>
            Update your team name and subdomain
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpdateTeam} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Team Name</Label>
              <Input
                id="name"
                name="name"
                defaultValue={team.name}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="subdomain">Subdomain</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="subdomain"
                  name="subdomain"
                  defaultValue={team.subdomain}
                  required
                  pattern="[a-z0-9-]+"
                />
                <span className="text-sm text-muted-foreground whitespace-nowrap">
                  .docs.yourdomain.com
                </span>
              </div>
            </div>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Saving..." : "Save Changes"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Team Members</CardTitle>
            <CardDescription>
              Manage who has access to this team
            </CardDescription>
          </div>
          <Dialog open={showInviteDialog} onOpenChange={setShowInviteDialog}>
            <DialogTrigger asChild>
              <Button size="sm">
                <UserPlus className="mr-2 h-4 w-4" />
                Invite
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Invite team member</DialogTitle>
                <DialogDescription>
                  Enter the email address of the person you want to invite.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email address</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="name@example.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setShowInviteDialog(false)}
                >
                  Cancel
                </Button>
                <Button onClick={handleInviteMember}>Send Invite</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {team.members.map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <Avatar>
                    <AvatarImage src={member.user.image || ""} />
                    <AvatarFallback>
                      {member.user.name?.[0]?.toUpperCase() || "U"}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium">{member.user.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {member.user.email}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm">
                        {member.role === "ADMIN" && (
                          <Crown className="mr-2 h-3 w-3" />
                        )}
                        {member.role}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuItem
                        onClick={() => handleChangeRole(member.id, "ADMIN")}
                      >
                        <Crown className="mr-2 h-4 w-4" />
                        Admin
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => handleChangeRole(member.id, "EDITOR")}
                      >
                        Editor
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveMember(member.id)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
