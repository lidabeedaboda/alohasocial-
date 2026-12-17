-- Place this Script in ServerScriptService.
-- The API key must be stored in this server Script only. Never put it in a LocalScript.
-- Replace the URL with your deployed Firebase Function URL.
-- For better security, rotate the key if it is ever exposed.

local Players = game:GetService("Players")
local HttpService = game:GetService("HttpService")

local FUNCTION_URL = "https://REGION-PROJECT_ID.cloudfunctions.net/recordRobloxMinutes"
local TRACKING_KEY = "PASTE_YOUR_SERVER_ONLY_TRACKING_KEY_HERE"
local MINUTES_PER_REPORT = 1
local REPORT_EVERY_SECONDS = 60

local function reportMinute(player)
    local ok, response = pcall(function()
        return HttpService:RequestAsync({
            Url = FUNCTION_URL,
            Method = "POST",
            Headers = {
                ["Content-Type"] = "application/json",
                ["x-aloha-tracking-key"] = TRACKING_KEY
            },
            Body = HttpService:JSONEncode({
                robloxUserId = tostring(player.UserId),
                minutes = MINUTES_PER_REPORT
            })
        })
    end)
    if not ok then
        warn("[Aloha Tracking] Request failed:", response)
    elseif not response.Success then
        warn("[Aloha Tracking] Server returned:", response.StatusCode, response.Body)
    end
end

while true do
    task.wait(REPORT_EVERY_SECONDS)
    for _, player in ipairs(Players:GetPlayers()) do
        task.spawn(reportMinute, player)
    end
end
