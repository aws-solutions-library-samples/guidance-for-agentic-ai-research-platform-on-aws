"use client";

import {
  IconCalendar,
  IconRobot,
  IconSearch,
  IconUsersGroup,
} from "@tabler/icons-react";
import * as React from "react";

import { NavMain } from "@/components/sidebar/nav-main";
import { NavSecondary } from "@/components/sidebar/nav-secondary";
import { NavTasks } from "@/components/sidebar/nav-tasks";
import { NavUser } from "@/components/sidebar/nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import Image from "next/image";

const data = {
  navMain: [
    {
      title: "Agents",
      url: "/agents",
      icon: IconRobot,
    },
    // {
    //   title: "Teams",
    //   url: "/teams",
    //   icon: IconUsersGroup,
    // },
    {
      title: "Scheduled Tasks",
      url: "/scheduled-tasks",
      icon: IconCalendar,
    },
  ],
  navSecondary: [
    {
      title: "Search",
      url: "#",
      icon: IconSearch,
    },
  ],
};

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:!p-1.5 -ml-2 hover:bg-transparent active:bg-transparent selection:bg-transparent "
            >
              <a>
                <Image
                  src={"/amazon.png"}
                  alt="Amazon Logo"
                  width={40}
                  height={40}
                />
                <span className="text-base font-semibold -ml-1">
                  AI Research Platform
                </span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
        <NavTasks />
        <NavSecondary items={data.navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  );
}
